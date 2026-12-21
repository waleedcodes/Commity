// [Commity Phase 2: Implement] api.js
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

const inflightRequests = new Map();
const responseCache = new Map();
const DEFAULT_CACHE_TTL_MS = 30 * 1000;
const DEFAULT_TIMEOUT_MS = 15 * 1000;

function serializeParams(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  return searchParams.toString();
}

async function parseResponseBody(response) {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  const text = await response.text().catch(() => '');
  return text ? { message: text } : null;
}

class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

class ApiService {
  constructor(baseURL = API_BASE_URL) {
    this.baseURL = baseURL.replace(/\/+$/, '');
  }

  async request(endpoint, options = {}) {
    const {
      timeoutMs = DEFAULT_TIMEOUT_MS,
      cacheTtlMs = 0,
      dedupe = false,
      signal: externalSignal,
      ...fetchOptions
    } = options;

    const method = (fetchOptions.method || 'GET').toUpperCase();
    const url = `${this.baseURL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const cacheKey = `${method}:${url}`;

    // Serve fresh GET cache hit
    if (method === 'GET' && cacheTtlMs > 0) {
      const cached = responseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
      }
    }

    // Deduplicate concurrent identical GET requests
    if (method === 'GET' && dedupe && inflightRequests.has(cacheKey)) {
      return inflightRequests.get(cacheKey);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timer);
        throw new ApiError('Request cancelled', 0);
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const exec = (async () => {
      try {
        const response = await fetch(url, {
          ...fetchOptions,
          method,
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
            ...fetchOptions.headers,
          },
        });

        const body = await parseResponseBody(response);

        if (!response.ok) {
          const message =
            body?.error?.message ||
            body?.message ||
            `Request failed with status ${response.status}`;
          throw new ApiError(message, response.status, body);
        }

        if (method === 'GET' && cacheTtlMs > 0) {
          responseCache.set(cacheKey, {
            data: body,
            expiresAt: Date.now() + cacheTtlMs,
          });
        }

        return body;
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (error?.name === 'AbortError') {
          throw new ApiError('Request timed out or was cancelled', 408, { originalError: error });
        }
        throw new ApiError('Network error occurred', 0, { originalError: error });
      } finally {
        clearTimeout(timer);
        if (externalSignal) {
          externalSignal.removeEventListener('abort', onExternalAbort);
        }
        if (dedupe) {
          inflightRequests.delete(cacheKey);
        }
      }
    })();

    if (method === 'GET' && dedupe) {
      inflightRequests.set(cacheKey, exec);
    }

    return exec;
  }

  invalidate(prefix = '') {
    if (!prefix) {
      responseCache.clear();
      return;
    }
    for (const key of responseCache.keys()) {
      if (key.includes(prefix)) responseCache.delete(key);
    }
  }

  async get(endpoint, params = {}, options = {}) {
    const queryString = serializeParams(params);
    const url = queryString ? `${endpoint}?${queryString}` : endpoint;
    return this.request(url, {
      method: 'GET',
      dedupe: true,
      cacheTtlMs: options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS,
      ...options,
    });
  }

  async post(endpoint, data, options = {}) {
    this.invalidate(endpoint);
    return this.request(endpoint, {
      method: 'POST',
      body: data !== undefined ? JSON.stringify(data) : undefined,
      ...options,
    });
  }

  async put(endpoint, data, options = {}) {
    this.invalidate(endpoint);
    return this.request(endpoint, {
      method: 'PUT',
      body: data !== undefined ? JSON.stringify(data) : undefined,
      ...options,
    });
  }

  async delete(endpoint, options = {}) {
    this.invalidate(endpoint);
    return this.request(endpoint, { method: 'DELETE', ...options });
  }
}

export const apiService = new ApiService();
export { ApiError };
