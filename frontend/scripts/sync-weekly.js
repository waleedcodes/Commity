// [Commity Phase 2: Implement] sync-weekly.js
/**
 * Weekly regional snapshot + stale profile sync for GitHub Actions / Cron.
 * Usage: node scripts/sync-weekly.js
 * Env:
 *   MONGODB_URI            - MongoDB connection string
 *   GITHUB_TOKENS / TOKEN  - GitHub token pool (comma-separated) or single token
 *   RANKING_REGIONS        - Optional comma-separated list of countries
 *   RANKING_PAGES          - Pages of 100 candidates per region (default: 5)
 */

const connectDB = require('../server/config/database');
const GitHubRankingService = require('../server/services/githubRankingService');
const syncWorker = require('../server/services/syncWorker');
const logger = require('../server/utils/logger');

const DEFAULT_REGIONS = [
  'Pakistan',
  'United States',
  'India',
  'Germany',
  'United Kingdom',
  'Canada',
  'Japan',
];

async function run() {
  try {
    logger.info('Starting Commity weekly snapshot & profile synchronization...');
    await connectDB();

    const regions = process.env.RANKING_REGIONS
      ? process.env.RANKING_REGIONS.split(',').map((r) => r.trim()).filter(Boolean)
      : DEFAULT_REGIONS;
    const pages = Math.min(10, Math.max(1, parseInt(process.env.RANKING_PAGES, 10) || 5));

    // 1. Rebuild authoritative regional RankingSnapshots
    for (const region of regions) {
      try {
        logger.info(`Generating weekly snapshot for '${region}' (${pages} pages)...`);
        const { snapshot, flagged } = await GitHubRankingService.generateRegionalRanking(region, {
          pages,
          topQuota: 256,
          minFollowers: 70,
          batchSize: 10,
        });
        logger.info(`Snapshot saved for '${region}': ${snapshot.usersRanked} ranked, ${flagged.length} anomalies filtered.`);
      } catch (regionErr) {
        logger.error(`Snapshot failed for '${region}': ${regionErr.message}`);
      }
    }

    // 2. Refresh stale individual profiles
    logger.info('Running stale profile refresh...');
    await syncWorker.runWeeklySync();

    logger.info('Weekly synchronization finished.');
    process.exit(0);
  } catch (err) {
    logger.error(`Fatal error during weekly sync: ${err.message || err}`);
    process.exit(1);
  }
}

run();
