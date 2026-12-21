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
