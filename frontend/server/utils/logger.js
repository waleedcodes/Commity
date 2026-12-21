// [Commity Phase 2: Implement] logger.js
const isDev = process.env.NODE_ENV !== 'production';

const formatMessage = (level, message, meta) => {
  const ts = new Date().toISOString();
  const suffix =
    meta !== undefined
      ? ` ${typeof meta === 'string' ? meta : JSON.stringify(meta)}`
      : '';
  return `[${ts}] [${level}] ${message}${suffix}`;
};

const logger = {
  info(message, meta) {
    console.log(formatMessage('INFO', message, meta));
  },
  warn(message, meta) {
    console.warn(formatMessage('WARN', message, meta));
  },
  error(message, meta) {
    console.error(formatMessage('ERROR', message, meta));
  },
  debug(message, meta) {
    if (isDev) {
      console.log(formatMessage('DEBUG', message, meta));
    }
  },
  http(messageOrReq, res, next) {
    // Support both string logging and Express middleware signature
    if (typeof next === 'function' && res && typeof res.on === 'function') {
      const start = Date.now();
      res.on('finish', () => {
        if (isDev) {
          console.log(formatMessage('HTTP', `${messageOrReq.method} ${messageOrReq.originalUrl} ${res.statusCode} ${Date.now() - start}ms`));
        }
      });
      return next();
    }
    if (isDev) {
      console.log(formatMessage('HTTP', messageOrReq, res));
    }
  },
  logRequest(req, res, responseTime) {
    if (isDev) {
      console.log(formatMessage('HTTP', `${req.method} ${req.originalUrl} ${res.statusCode} ${responseTime}ms`));
    }
  },
  logAPICall(method, url, statusCode, duration, error = null) {
    const payload = { method, url, statusCode, duration: `${duration}ms`, timestamp: new Date().toISOString() };
    if (error) {
      payload.error = error.message || String(error);
      logger.error(`API Call Failed: ${JSON.stringify(payload)}`);
    } else if (isDev) {
      logger.info(`API Call: ${JSON.stringify(payload)}`);
    }
  },
  logGitHubAPI(endpoint, rateLimit, error = null) {
    const payload = {
      endpoint,
      rateLimit: {
        remaining: rateLimit?.remaining ?? 0,
        limit: rateLimit?.limit ?? 0,
        resetTime: rateLimit?.reset ? new Date(rateLimit.reset * 1000).toISOString() : null,
      },
      timestamp: new Date().toISOString(),
    };
    if (error) {
      payload.error = error.message || String(error);
      logger.error(`GitHub API Error: ${JSON.stringify(payload)}`);
    } else if (isDev) {
      logger.info(`GitHub API Call: ${JSON.stringify(payload)}`);
    }
  },
  logDatabaseOperation(operation, collection, duration, error = null) {
    const payload = { operation, collection, duration: `${duration}ms`, timestamp: new Date().toISOString() };
    if (error) {
      payload.error = error.message || String(error);
      logger.error(`Database Error: ${JSON.stringify(payload)}`);
    } else {
      logger.debug(`Database Operation: ${JSON.stringify(payload)}`);
    }
  },
  logUserActivity(userId, action, metadata = {}) {
    logger.info(`User Activity: ${JSON.stringify({ userId, action, metadata, timestamp: new Date().toISOString() })}`);
  },
};

module.exports = logger;
