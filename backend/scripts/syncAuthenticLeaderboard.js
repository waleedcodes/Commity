// [Commity Phase 2: Implement] syncAuthenticLeaderboard.js
require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const GitHubRankingService = require('../src/services/githubRankingService');
const CacheManager = require('../src/utils/cache');

const REGION = (process.argv[2] || 'Pakistan').trim();
const CANDIDATE_PAGES = Math.min(10, Math.max(1, parseInt(process.argv[3], 10) || 5));

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in backend/.env');
  }

  console.log(`[Sync] Connecting to MongoDB...`);
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  console.log(`[Sync] Connected (${mongoose.connection.name}).`);

  const { snapshot, topRanked, flagged } = await GitHubRankingService.generateRegionalRanking(REGION, {
    pages: CANDIDATE_PAGES,
    topQuota: 256,
    minFollowers: 70,
    batchSize: 10,
  });

  CacheManager.flushAll();

  console.log(`\n[Sync] Saved RankingSnapshot ${snapshot._id}`);
  console.log(`[Sync] Flagged anomalies (${flagged.length}):`, flagged);
  console.log(`[Sync] Ranked: ${topRanked.length} (minFollowers: ${snapshot.minimumFollowers})`);

  console.log(`\nTop 10 verified developers in ${REGION}:`);
  topRanked.slice(0, 10).forEach((u) => {
    console.log(
      `  #${u.countryRankAll} @${u.username} — ${u.totalContributions.toLocaleString()} contribs (pub: ${u.publicContributions.toLocaleString()}, commits: ${u.totalCommits.toLocaleString()}, followers: ${u.followers})`
    );
  });

  const waleed = topRanked.find((u) => u.username === 'waleedcodes');
  if (waleed) {
    console.log(
      `\n@waleedcodes: #${waleed.countryRankAll} (All) | #${waleed.countryRankPublic} (Public) | #${waleed.countryRankCommits} (Commits) — ${waleed.totalContributions.toLocaleString()} contribs`
    );
  }

  await mongoose.disconnect();
  console.log('[Sync] Done.');
}

main().catch((err) => {
  console.error('[Sync] Failed:', err.message);
  process.exit(1);
});
