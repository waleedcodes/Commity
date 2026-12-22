// [Commity Phase 1: Prepare] syncAuthenticLeaderboard.js
require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const GitHubService = require('../src/services/githubService');
const GitHubRankingService = require('../src/services/githubRankingService');
const User = require('../src/models/User');
const RankingSnapshot = require('../src/models/RankingSnapshot');
const CacheManager = require('../src/utils/cache');

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

const REGION = (process.argv[2] || 'Pakistan').trim();
const REGION_KEY = REGION.toLowerCase().replace(/\s+/g, '_');
const CANDIDATE_PAGES = Math.min(10, Math.max(1, parseInt(process.argv[3], 10) || 5));
const TOP_QUOTA = 256;
const MIN_FOLLOWERS = 70;
const BATCH_SIZE = 10;

async function fetchBatchMetrics(gh, batch) {
  const query = `query {
    ${batch
      .map(
        (u, idx) => `
      u${idx}: user(login: "${String(u.username).replace(/[^a-zA-Z0-9-]/g, '')}") {
        databaseId
        login
        name
        avatarUrl
        url
        location
        bio
        followers { totalCount }
        following { totalCount }
        repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 1, orderBy: { field: STARGAZERS, direction: DESC }) {
          totalCount
          nodes {
            primaryLanguage { name }
          }
        }
        contributionsCollection {
          contributionCalendar { totalContributions }
          restrictedContributionsCount
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          totalPullRequestReviewContributions
        }
      }`
      )
      .join('\n')}
  }`;

  const data = await gh.graphql(query);
  const metrics = [];

  for (const key of Object.keys(data || {})) {
    const u = data[key];
    if (!u || !u.login) continue;

    const total = u.contributionsCollection?.contributionCalendar?.totalContributions || 0;
    const privateContribs = u.contributionsCollection?.restrictedContributionsCount || 0;
    const publicContribs = Math.max(0, total - privateContribs);
    const commits = u.contributionsCollection?.totalCommitContributions || 0;
    const prs = u.contributionsCollection?.totalPullRequestContributions || 0;
    const issues = u.contributionsCollection?.totalIssueContributions || 0;
    const reviews = u.contributionsCollection?.totalPullRequestReviewContributions || 0;
    const followers = u.followers?.totalCount || 0;
    const primaryLanguage = u.repositories?.nodes?.[0]?.primaryLanguage?.name || null;

    const record = {
      githubId: u.databaseId,
      username: u.login.toLowerCase(),
      name: u.name || u.login,
      avatarUrl: u.avatarUrl,
      htmlUrl: u.url || `https://github.com/${u.login}`,
      location: u.location || REGION,
      bio: u.bio || null,
      followers,
      following: u.following?.totalCount || 0,
      publicRepos: u.repositories?.totalCount || 0,
      totalContributions: total,
      publicContributions: publicContribs,
      privateContributions: privateContribs,
      totalCommits: commits,
      totalPullRequests: prs,
      totalIssues: issues,
      totalReviews: reviews,
      primaryLanguage,
    };

    record.isSpamAnomaly = GitHubRankingService.isSpamAnomaly(record);
    metrics.push(record);
  }

  return metrics;
}

async function syncAuthenticLeaderboard() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is not set in backend/.env');
  }

  console.log(`[Sync] Connecting to MongoDB...`);
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  console.log(`[Sync] Connected (${mongoose.connection.name}).`);

  const gh = new GitHubService();

  console.log(`[Sync] Discovering candidates for '${REGION}' (${CANDIDATE_PAGES} pages by followers)...`);
  const seen = new Set();
  const candidates = [];
  let totalUsersFound = 0;

  for (let p = 1; p <= CANDIDATE_PAGES; p++) {
    const res = await gh.searchUsers(`location:"${REGION}" type:user`, {
      sort: 'followers',
      order: 'desc',
      per_page: 100,
      page: p,
    });
    if (p === 1 && res.totalCount) {
      totalUsersFound = res.totalCount;
    }
    for (const u of res.users || []) {
      const key = String(u.username || '').toLowerCase();
      if (key && !seen.has(key) && u.type !== 'Organization') {
        seen.add(key);
        candidates.push(u);
      }
    }
    console.log(`  Page ${p}/${CANDIDATE_PAGES}: ${candidates.length} unique candidates (total in region: ${totalUsersFound.toLocaleString()})`);
    await sleep(300);
  }

  console.log(`[Sync] Querying verified 365-day GraphQL metrics in batches of ${BATCH_SIZE}...`);
  const userMetrics = [];
  let failedBatches = 0;

  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    const batch = candidates.slice(i, i + BATCH_SIZE);
    try {
      const rows = await fetchBatchMetrics(gh, batch);
      userMetrics.push(...rows);
    } catch (err) {
      // Retry once with smaller half-batches if GitHub hits a temporary resource limit
      console.warn(`\n  Batch ${i} failed (${err.message}); retrying in chunks of 5...`);
      for (let j = 0; j < batch.length; j += 5) {
        try {
          const rows = await fetchBatchMetrics(gh, batch.slice(j, j + 5));
          userMetrics.push(...rows);
        } catch (innerErr) {
          failedBatches++;
          console.warn(`  Sub-batch ${i + j} skipped: ${innerErr.message}`);
        }
        await sleep(300);
      }
    }
    process.stdout.write('.');
    await sleep(150);
  }

  console.log(`\n[Sync] Fetched ${userMetrics.length} candidate profiles (failed sub-batches: ${failedBatches}).`);

  // Disqualify spam/bot anomalies and clear any stale ranks in MongoDB
  const spamAccounts = userMetrics.filter((u) => u.isSpamAnomaly).map((u) => u.username);
  console.log(`[Sync] Flagged anomalies (${spamAccounts.length}):`, spamAccounts);

  if (spamAccounts.length > 0) {
    await User.updateMany(
      { username: { $in: spamAccounts } },
      {
        $set: {
          countryRank: null,
          countryRankAll: null,
          countryRankPublic: null,
          countryRankCommits: null,
          dataQuality: 'unverified',
        },
      }
    );
  }

  // Keep only legitimate developers meeting the minimum follower threshold
  const qualifiedPool = userMetrics.filter(
    (u) => !u.isSpamAnomaly && u.githubId && (u.followers || 0) >= MIN_FOLLOWERS
  );
  console.log(`[Sync] Qualified pool (${MIN_FOLLOWERS}+ followers, non-anomalous): ${qualifiedPool.length}`);

  if (qualifiedPool.length === 0) {
    throw new Error('No qualified candidates fetched; aborting snapshot write.');
  }

  // 3-category ranking with follower tie-breaker
  const byAll = [...qualifiedPool].sort(
    (a, b) => (b.totalContributions || 0) - (a.totalContributions || 0) || (b.followers || 0) - (a.followers || 0)
  );
  const byPublic = [...qualifiedPool].sort(
    (a, b) => (b.publicContributions || 0) - (a.publicContributions || 0) || (b.followers || 0) - (a.followers || 0)
  );
  const byCommits = [...qualifiedPool].sort(
    (a, b) => (b.totalCommits || 0) - (a.totalCommits || 0) || (b.followers || 0) - (a.followers || 0)
  );

  const rankAllMap = new Map(byAll.map((u, i) => [u.username, i + 1]));
  const rankPublicMap = new Map(byPublic.map((u, i) => [u.username, i + 1]));
  const rankCommitsMap = new Map(byCommits.map((u, i) => [u.username, i + 1]));

  const topRanked = byAll.slice(0, TOP_QUOTA).map((u) => {
    const countryRankAll = rankAllMap.get(u.username);
    const countryRankPublic = rankPublicMap.get(u.username);
    const countryRankCommits = rankCommitsMap.get(u.username);
    return {
      ...u,
      rank: countryRankAll,
      countryRankAll,
      countryRankPublic,
      countryRankCommits,
      dataQuality: 'verified',
    };
  });

  // Reset stale ranks for any existing users in this region NOT in the new topRanked list
  const rankedUsernames = topRanked.map((u) => u.username);
  await User.updateMany(
    {
      location: { $regex: REGION, $options: 'i' },
      username: { $nin: rankedUsernames },
      countryRank: { $ne: null },
    },
    {
      $set: {
        countryRank: null,
        countryRankAll: null,
        countryRankPublic: null,
        countryRankCommits: null,
      },
    }
  );

  // Save authoritative snapshot
  const minimumFollowers = Math.max(
    MIN_FOLLOWERS,
    Math.min(...topRanked.map((u) => u.followers))
  );

  const snapshot = await RankingSnapshot.create({
    region: REGION,
    regionKey: REGION_KEY,
    period: 'weekly',
    generatedAt: new Date(),
    totalUsersFound: totalUsersFound || qualifiedPool.length,
    minimumFollowers,
    candidatesConsidered: qualifiedPool.length,
    usersRanked: topRanked.length,
    cadence: '7-Day Weekly Snapshots',
    dataSource: 'Commity Autonomous Engine (GitHub GraphQL)',
    rankings: topRanked.map((c) => ({
      rank: c.rank,
      countryRankAll: c.countryRankAll,
      countryRankPublic: c.countryRankPublic,
      countryRankCommits: c.countryRankCommits,
      username: c.username,
      name: c.name,
      avatarUrl: c.avatarUrl,
      location: c.location,
      totalContributions: c.totalContributions,
      publicContributions: c.publicContributions,
      privateContributions: c.privateContributions,
      totalCommits: c.totalCommits,
      totalPullRequests: c.totalPullRequests,
      totalIssues: c.totalIssues,
      totalReviews: c.totalReviews,
      followers: c.followers,
      primaryLanguage: c.primaryLanguage,
      dataQuality: 'verified',
    })),
  });
  console.log(`[Sync] Saved RankingSnapshot ${snapshot._id} (${topRanked.length} users, minFollowers: ${minimumFollowers}).`);

  // Single bulkWrite using real GitHub databaseId (prevents E11000 fake-ID collisions)
  const now = new Date();
  const bulkOps = topRanked.map((cand) => ({
    updateOne: {
      filter: { username: cand.username },
      update: {
        $set: {
          githubId: cand.githubId,
          name: cand.name,
          avatarUrl: cand.avatarUrl,
          htmlUrl: cand.htmlUrl,
          location: cand.location,
          bio: cand.bio,
          followers: cand.followers,
          following: cand.following,
          publicRepos: cand.publicRepos,
          totalContributions: cand.totalContributions,
          publicContributions: cand.publicContributions,
          privateContributions: cand.privateContributions,
          totalCommits: cand.totalCommits,
          totalPullRequests: cand.totalPullRequests,
          totalIssues: cand.totalIssues,
          totalReviews: cand.totalReviews,
          countryRank: cand.countryRankAll,
          countryRankAll: cand.countryRankAll,
          countryRankPublic: cand.countryRankPublic,
          countryRankCommits: cand.countryRankCommits,
          accountType: 'User',
          contributionSource: 'github_graphql',
          dataQuality: 'verified',
          statsUpdatedAt: now,
          lastFetchedAt: now,
          isActive: true,
        },
        $setOnInsert: {
          githubCreatedAt: new Date('2020-01-01'),
          githubUpdatedAt: now,
        },
      },
      upsert: true,
    },
  }));

  if (bulkOps.length > 0) {
    const bulkRes = await User.bulkWrite(bulkOps, { ordered: false });
    console.log(`[Sync] BulkWrite complete (upserted: ${bulkRes.upsertedCount}, modified: ${bulkRes.modifiedCount}).`);
  }

  CacheManager.flushAll();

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

syncAuthenticLeaderboard().catch((err) => {
  console.error('[Sync] Failed:', err.message);
  process.exit(1);
});
