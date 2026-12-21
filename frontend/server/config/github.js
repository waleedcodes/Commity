// [Commity Phase 2: Implement] github.js
const { Octokit } = require('@octokit/rest');
const { graphql } = require('@octokit/graphql');
const logger = require('../utils/logger');

const isTokenPlaceholder = (token) => {
  return !token || 
         token === 'your_github_personal_access_token_here' || 
         token.includes('your_github_personal_access_token') ||
         token.trim() === '';
};

const getTokenPool = () => {
  const pool = [];
  if (process.env.GITHUB_TOKENS) {
    process.env.GITHUB_TOKENS.split(',')
      .map((t) => t.trim())
      .filter((t) => !isTokenPlaceholder(t))
      .forEach((t) => pool.push(t));
  }
  if (pool.length === 0 && !isTokenPlaceholder(process.env.GITHUB_TOKEN)) {
    pool.push(process.env.GITHUB_TOKEN.trim());
  }
  return pool;
};

let tokenCursor = 0;
const octokitPool = new Map();
const graphqlPool = new Map();

// Lightweight semaphore to prevent GitHub abuse-limit bursts during traffic spikes
const MAX_CONCURRENT = Math.max(1, parseInt(process.env.GITHUB_MAX_CONCURRENCY, 10) || 8);
let activeSlots = 0;
const waitQueue = [];

const withGitHubSlot = async (fn) => {
  if (activeSlots >= MAX_CONCURRENT) {
    await new Promise((resolve) => waitQueue.push(resolve));
  }
  activeSlots += 1;
  try {
    return await fn();
  } finally {
    activeSlots -= 1;
    const next = waitQueue.shift();
    if (next) next();
  }
};

const pickToken = () => {
  const pool = getTokenPool();
  if (pool.length === 0) return null;
  const token = pool[tokenCursor % pool.length];
  tokenCursor = (tokenCursor + 1) % pool.length;
  return token;
};

// GitHub API configuration (cached per token + round-robin rotation)
const createGitHubClient = () => {
  const auth = pickToken();
  const cacheKey = auth || '__anon__';
  if (octokitPool.has(cacheKey)) {
    return octokitPool.get(cacheKey);
  }

  if (!auth) {
    logger.warn('Valid GITHUB_TOKEN not provided. Using unauthenticated GitHub client.');
  }

  const clientOptions = {
    userAgent: 'Commity-Analytics/2.0',
    timeZone: 'UTC',
    request: { timeout: 10000 },
    throttle: {
      onRateLimit: (retryAfter, options) => {
        logger.warn(`Rate limit exceeded. Retrying after ${retryAfter}s for ${options.method} ${options.url}`);
        return true;
      },
      onAbuseLimit: (retryAfter, options) => {
        logger.error(`Abuse detection triggered for ${options.method} ${options.url}`);
        return false;
      },
    },
  };

  if (auth) {
    clientOptions.auth = auth;
  }

  const client = new Octokit(clientOptions);
  octokitPool.set(cacheKey, client);
  return client;
};

// GraphQL client for complex queries (cached per token + round-robin rotation)
const createGraphQLClient = () => {
  const auth = pickToken();
  if (!auth) {
    return async () => {
      throw new Error('GraphQL requires a valid GITHUB_TOKEN');
    };
  }

  if (graphqlPool.has(auth)) {
    return graphqlPool.get(auth);
  }

  const client = graphql.defaults({
    headers: {
      authorization: `token ${auth}`,
      'user-agent': 'Commity-Analytics/2.0',
    },
  });
  graphqlPool.set(auth, client);
  return client;
};

// GitHub API endpoints and configurations
const GITHUB_CONFIG = {
  // API endpoints
  BASE_URL: 'https://api.github.com',
  GRAPHQL_URL: 'https://api.github.com/graphql',
  
  // Rate limits
  REST_RATE_LIMIT: 5000, // requests per hour
  GRAPHQL_RATE_LIMIT: 5000, // points per hour
  
  // Pagination
  DEFAULT_PER_PAGE: 30,
  MAX_PER_PAGE: 100,
  
  // Cache settings
  CACHE_TTL: 300, // 5 minutes in seconds
  
  // Retry settings
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000, // 1 second
};

// Verify GitHub token validity
const verifyGitHubToken = async () => {
  try {
    const octokit = createGitHubClient();
    const { data } = await octokit.rest.users.getAuthenticated();
    
    logger.info(`✅ GitHub token verified for user: ${data.login}`);
    return {
      valid: true,
      user: data,
      scopes: data.scopes || [],
    };
  } catch (error) {
    logger.error('❌ GitHub token verification failed:', error.message);
    return {
      valid: false,
      error: error.message,
    };
  }
};

// Get rate limit status
const getRateLimit = async () => {
  try {
    const octokit = createGitHubClient();
    const { data } = await octokit.rest.rateLimit.get();
    
    return {
      core: data.rate,
      search: data.search,
      graphql: data.graphql,
      integration_manifest: data.integration_manifest,
    };
  } catch (error) {
    logger.error('Error fetching rate limit:', error.message);
    throw error;
  }
};

module.exports = {
  createGitHubClient,
  createGraphQLClient,
  getTokenPool,
  withGitHubSlot,
  GITHUB_CONFIG,
  verifyGitHubToken,
  getRateLimit,
};
