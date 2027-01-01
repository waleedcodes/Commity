// [Commity Phase 2: Implement] index.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const connectDB = require('./config/database');
const logger = require('./utils/logger');
const userRoutes = require('./routes/users');
const leaderboardRoutes = require('./routes/leaderboard');
const analyticsRoutes = require('./routes/analytics');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 5001;

app.set('trust proxy', 1);
app.use(helmet());
app.use(compression());

// Request latency header & lightweight access log
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (req.path !== '/health') {
      logger.http(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
    }
  });
  next();
});

const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'production'
    ? (parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 200)
    : 10000,
  message: {
    success: false,
    error: { message: 'Too many requests. Please try again later.', type: 'RATE_LIMIT_ERROR' },
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

app.use(cors({
  origin: process.env.FRONTEND_URL
    ? process.env.FRONTEND_URL.split(',').map((s) => s.trim())
    : 'http://localhost:3000',
  credentials: true,
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Health check with DB state
app.get('/health', (_req, res) => {
  const dbStateMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  const dbState = dbStateMap[mongoose.connection.readyState] || 'unknown';
  const healthy = mongoose.connection.readyState === 1;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    database: dbState,
    uptime: Math.round(process.uptime()),
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use('/api/users', userRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/analytics', analyticsRoutes);
app.get('/api/platform/stats', require('./controllers/analyticsController').getPlatformStats);
app.get('/api/explore/issues', require('./controllers/analyticsController').exploreIssues);

app.use('*', notFound);
app.use(errorHandler);

let server = null;

const shutdown = async (signal) => {
  logger.info(`${signal} received: closing server and database connections`);
  const closeDb = async () => {
    try {
      await mongoose.connection.close();
      logger.info('MongoDB connection closed');
    } catch (err) {
      logger.error('Error closing MongoDB connection:', err);
    }
    process.exit(0);
  };

  if (server) {
    server.close(closeDb);
  } else {
    await closeDb();
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

app.close = async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.connection.close();
};

if (require.main === module) {
  connectDB()
    .then(() => {
      server = app.listen(PORT, () => {
        logger.info(`Commity API listening on port ${PORT}`);
      });

      if (process.env.ENABLE_SCHEDULED_UPDATES === 'true') {
        try {
          const SyncWorker = require('./services/syncWorker');
          if (typeof SyncWorker.start === 'function') {
            SyncWorker.start();
          }
        } catch (err) {
          logger.warn(`Scheduled worker disabled: ${err.message}`);
        }
      }
    })
    .catch((err) => {
      logger.error('Failed to start server:', err.message);
      process.exit(1);
    });
}

module.exports = app;
