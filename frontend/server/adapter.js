// [Commity Phase 2: Implement] adapter.js
import { NextResponse } from 'next/server';
const connectDB = require('./config/database');
const logger = require('./utils/logger');

function normalizeError(err) {
  if (!err) {
    return { statusCode: 500, type: 'SERVER_ERROR', message: 'Internal Server Error' };
  }

  if (err.name === 'CastError') {
    return { statusCode: 400, type: 'VALIDATION_ERROR', message: 'Invalid resource ID format' };
  }

  if (err.code === 11000) {
    const field = err.keyValue ? Object.keys(err.keyValue)[0] : 'Resource';
    return { statusCode: 409, type: 'VALIDATION_ERROR', message: `${field} already exists` };
  }

  if (err.name === 'ValidationError' && err.errors) {
    const message = Object.values(err.errors).map((v) => v.message).join(', ');
    return { statusCode: 400, type: 'VALIDATION_ERROR', message };
  }

  if (err.status === 429 || err.message?.toLowerCase().includes('rate limit')) {
    return {
      statusCode: 429,
      type: 'RATE_LIMIT_ERROR',
      message: 'Rate limit exceeded. Please try again later.',
    };
  }

  if (err.name === 'HttpError' && err.status) {
    const mapped =
      err.status === 404 ? 404 : err.status === 403 ? 403 : err.status === 401 ? 401 : 502;
    return {
      statusCode: mapped,
      type: 'GITHUB_API_ERROR',
      message: err.message || 'GitHub API request failed',
    };
  }

  return {
    statusCode: err.statusCode || 500,
    type: err.type || 'SERVER_ERROR',
    message: err.message || 'Internal Server Error',
  };
}

/**
 * Adapter that executes Express-style controller functions within Next.js App Router.
 */
export async function handleRequest(handler, request, context = {}) {
  const startedAt = Date.now();
  const url = new URL(request.url);

  try {
    await connectDB();
  } catch (dbError) {
    logger.error(`[DB] Connection failed for ${url.pathname}: ${dbError.message}`);
    return NextResponse.json(
      {
        success: false,
        error: {
          message: 'Database temporarily unavailable',
          type: 'DATABASE_ERROR',
        },
      },
      { status: 503 }
    );
  }

  const query = Object.fromEntries(url.searchParams.entries());

  let params = {};
  if (context && context.params) {
    params = typeof context.params.then === 'function' ? await context.params : context.params;
  }

  let body = {};
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    try {
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        body = await request.json();
      } else {
        const text = await request.text();
        if (text) {
          try {
            body = JSON.parse(text);
          } catch {
            body = text;
          }
        }
      }
    } catch {
      body = {};
    }
  }

  let statusCode = 200;
  const headers = new Headers();

  const req = {
    method: request.method,
    url: request.url,
    originalUrl: url.pathname + url.search,
    path: url.pathname,
    query,
    params,
    body,
    headers: Object.fromEntries(request.headers.entries()),
    ip: request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1',
    get(headerName) {
      return request.headers.get(headerName);
    },
  };

  const res = {
    status(code) {
      statusCode = code;
      return res;
    },
    setHeader(name, value) {
      if (value !== undefined && value !== null) {
        headers.set(name, String(value));
      }
      return res;
    },
    header(name, value) {
      if (value !== undefined && value !== null) {
        headers.set(name, String(value));
      }
      return res;
    },
    getHeader(name) {
      return headers.get(name);
    },
  };

  return new Promise((resolve) => {
    let resolved = false;

    const finalize = (response) => {
      if (resolved) return;
      resolved = true;
      const durationMs = Date.now() - startedAt;
      response.headers.set('X-Response-Time', `${durationMs}ms`);
      resolve(response);
    };

    const next = (err) => {
      if (err) {
        const normalized = normalizeError(err);
        logger.error(`[API] ${request.method} ${url.pathname} -> ${normalized.statusCode}: ${normalized.message}`);
        finalize(
          NextResponse.json(
            {
              success: false,
              error: {
                message: normalized.message,
                type: normalized.type,
              },
            },
            { status: normalized.statusCode, headers }
          )
        );
      } else {
        finalize(NextResponse.json({ success: true }, { status: statusCode, headers }));
      }
    };

    res.json = (data) => {
      headers.set('Content-Type', 'application/json; charset=utf-8');
      if (request.method === 'GET' && statusCode === 200 && !headers.has('Cache-Control')) {
        headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
      }
      finalize(new NextResponse(JSON.stringify(data), { status: statusCode, headers }));
      return res;
    };

    res.send = (data) => {
      finalize(new NextResponse(data, { status: statusCode, headers }));
      return res;
    };

    res.end = () => {
      finalize(new NextResponse(null, { status: statusCode, headers }));
      return res;
    };

    try {
      const result = handler(req, res, next);
      if (result && typeof result.then === 'function') {
        result.catch(next);
      }
    } catch (error) {
      next(error);
    }
  });
}
