// [Commity Phase 2: Implement] githubRankingService.js
const GitHubService = require('./githubService');
const User = require('../models/User');
const RankingSnapshot = require('../models/RankingSnapshot');
const logger = require('../utils/logger');
const Helpers = require('../utils/helpers');

class GitHubRankingService {
  constructor() {
    this.githubService = new GitHubService();
  }

  /**
   * Detect automated commit-loop/script anomalies so bots cannot hijack #1 ranks.
   * Covers both public commit bursts and extreme private/restricted contribution loops.
   */
  isSpamAnomaly(user) {
    if (!user) return false;
    const commits = user.totalCommits || 0;
    const total = user.totalContributions || 0;
    const followers = user.followers || 0;
    return (
      (commits > 30000 && followers < 200) ||
      (total > 50000 && followers < 200) ||
      total > 200000
    );
  }

  /**
   * Canonical MongoDB query filter excluding organizations, unverified rows,
   * and anomalous automated commit accounts.
   */
  getNonSpamMongoFilter() {
    return {
      isActive: true,
      accountType: { $ne: 'Organization' },
      dataQuality: { $ne: 'unverified' },
      totalContributions: { $lte: 200000 },
      $nor: [
        { totalCommits: { $gt: 30000 }, followers: { $lt: 200 } },
        { totalContributions: { $gt: 50000 }, followers: { $lt: 200 } },
      ],
    };
  }

  /**
   * Step 1: Discover individual candidate developers in a region ordered by followers.
   * (GitHub API limitation: User search only supports sorting by followers, repositories, or joined date, not contributions.)
   * @param {string} region - Region name e.g. "Pakistan", "United States"
   * @param {object} options - Search options
   * @returns {Promise<{ totalUsersFound: number, candidates: Array }>}
   */
  async discoverCandidates(region, options = {}) {
    const limit = options.limit || 50;
    const cleanRegion = region.trim();
    const query = `location:"${cleanRegion}" type:user`;

    logger.info(`🔍 [GitHubRankingService] Discovering candidate developers for '${cleanRegion}'...`);

    try {
      const searchRes = await this.githubService.searchUsers(query, {
        sort: 'followers',
        order: 'desc',
        per_page: Math.min(limit, 100),
        page: options.page || 1,
      });

      const individualCandidates = (searchRes.users || []).filter(u => u.type !== 'Organization');

      return {
        totalUsersFound: searchRes.totalCount || individualCandidates.length,
        candidates: individualCandidates,
      };
    } catch (error) {
      logger.error(`[GitHubRankingService] Candidate discovery failed for '${cleanRegion}':`, error.message);
      throw error;
    }
  }

  /**
   * Step 2: Fetch genuine, verified contribution and profile metrics via GitHub GraphQL & REST.
   * NO fake multipliers (0.8, 0.15, 0.05). Stores exact numbers from GitHub.
   * @param {string} username - GitHub username
   * @returns {Promise<object>} Verified metrics
   */
  async fetchCandidateMetrics(username) {
    try {
      const [profile, contributions, languages] = await Promise.all([
        this.githubService.getUserProfile(username).catch(() => null),
        this.githubService.getUserContributions(username).catch(() => null),
        this.githubService.getUserLanguages(username).catch(() => []),
      ]);

      if (!profile) return null;

      const publicContribs = contributions?.publicContributions || 0;
      const privateContribs = contributions?.privateContributions || 0;
      const totalContributions = contributions?.totalContributions || (publicContribs + privateContribs);

      return {
        githubId: profile.githubId,
        username: profile.username.toLowerCase(),
        name: profile.name || profile.username,
        avatarUrl: profile.avatarUrl,
        htmlUrl: profile.htmlUrl,
        company: profile.company || null,
        location: profile.location || null,
        bio: profile.bio || null,
        followers: profile.followers || 0,
        following: profile.following || 0,
        publicRepos: profile.publicRepos || 0,
        totalContributions,
        publicContributions: publicContribs,
        privateContributions: privateContribs,
        totalCommits: contributions?.totalCommits || 0,
        totalPullRequests: contributions?.totalPullRequests || 0,
        totalIssues: contributions?.totalIssues || 0,
        totalReviews: contributions?.totalReviews || 0,
        contributionStreak: contributions?.contributionStreak || 0,
        longestStreak: contributions?.longestStreak || 0,
        contributionCalendar: contributions?.contributionCalendar || [],
        topLanguages: (languages || []).slice(0, 10),
        primaryLanguage: languages?.[0]?.name || null,
        dataQuality: 'verified',
        contributionSource: 'github_graphql',
      };
    } catch (error) {
      logger.warn(`[GitHubRankingService] Failed to fetch metrics for @${username}: ${error.message}`);
      return null;
    }
  }

  /**
   * Query verified 365-day metrics for a batch of usernames in a single GraphQL call.
   * Uses real GitHub databaseId and top repo primaryLanguage.
   */
  async fetchBatchGraphQLMetrics(batch, defaultRegion = 'Pakistan') {
    const query = `query {
      ${batch
        .map(
          (u, idx) => `
        u${idx}: user(login: "${String(u.username || '').replace(/[^a-zA-Z0-9-]/g, '')}") {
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

    const data = await this.githubService.graphql(query);
    const metrics = [];

    for (const key of Object.keys(data || {})) {
      const u = data[key];
      if (!u || !u.login) continue;

      const total = u.contributionsCollection?.contributionCalendar?.totalContributions || 0;
      const privateContribs = u.contributionsCollection?.restrictedContributionsCount || 0;
      const publicContribs = Math.max(0, total - privateContribs);
      const record = {
        githubId: u.databaseId,
        username: u.login.toLowerCase(),
        name: u.name || u.login,
        avatarUrl: u.avatarUrl,
        htmlUrl: u.url || `https://github.com/${u.login}`,
        location: u.location || defaultRegion,
        bio: u.bio || null,
        followers: u.followers?.totalCount || 0,
        following: u.following?.totalCount || 0,
        publicRepos: u.repositories?.totalCount || 0,
        totalContributions: total,
        publicContributions: publicContribs,
        privateContributions: privateContribs,
        totalCommits: u.contributionsCollection?.totalCommitContributions || 0,
        totalPullRequests: u.contributionsCollection?.totalPullRequestContributions || 0,
        totalIssues: u.contributionsCollection?.totalIssueContributions || 0,
        totalReviews: u.contributionsCollection?.totalPullRequestReviewContributions || 0,
        primaryLanguage: u.repositories?.nodes?.[0]?.primaryLanguage?.name || null,
      };
      record.isSpamAnomaly = this.isSpamAnomaly(record);
      metrics.push(record);
    }

    return metrics;
  }

  /**
   * Full End-to-End Regional Ranking Pipeline:
   * Batched Candidate Discovery -> Batched GraphQL Metrics -> Anti-Spam Filtering ->
   * 3-Category Sort -> Immutable RankingSnapshot + Atomic bulkWrite.
   * @param {string} region - Region name (e.g. "Pakistan", "United States")
   * @param {object} options - { pages, topQuota, minFollowers, batchSize, regionKey }
   * @returns {Promise<{ snapshot: RankingSnapshot, topRanked: Array, flagged: Array }>}
   */
  async generateRegionalRanking(region = 'Pakistan', options = {}) {
    const startTime = Date.now();
    const pages = Math.min(10, Math.max(1, options.pages || Math.ceil((options.candidateLimit || 500) / 100)));
    const topQuota = options.topQuota || 256;
    const minFollowersGate = options.minFollowers ?? 70;
    const batchSize = options.batchSize || 10;
    const regionKey = (options.regionKey || region).toLowerCase().trim().replace(/\s+/g, '_');

    logger.info(`[RankingEngine] Starting snapshot generation for '${region}' (pages=${pages}, quota=${topQuota}, minFollowers=${minFollowersGate})`);

    // 1. Discover unique individual candidates ordered by followers
    const seen = new Set();
    const candidates = [];
    let totalUsersFound = 0;

    for (let page = 1; page <= pages; page++) {
      const searchRes = await this.discoverCandidates(region, { limit: 100, page });
      if (page === 1 && searchRes.totalUsersFound) {
        totalUsersFound = searchRes.totalUsersFound;
      }
      for (const u of searchRes.candidates || []) {
        const key = String(u.username || '').toLowerCase();
        if (key && !seen.has(key) && u.type !== 'Organization') {
          seen.add(key);
          candidates.push(u);
        }
      }
      if (!searchRes.candidates || searchRes.candidates.length === 0) break;
      if (page < pages) await Helpers.sleep(250);
    }

    logger.info(`[RankingEngine] Discovered ${candidates.length} unique candidates for '${region}' (total in region: ${totalUsersFound.toLocaleString()})`);

    // 2. Fetch verified GraphQL metrics in batches with smaller-chunk retry on transient errors
    const allMetrics = [];
    let failedSubBatches = 0;

    for (let i = 0; i < candidates.length; i += batchSize) {
      const batch = candidates.slice(i, i + batchSize);
      try {
        const rows = await this.fetchBatchGraphQLMetrics(batch, region);
        allMetrics.push(...rows);
      } catch (err) {
        logger.warn(`[RankingEngine] Batch ${i} failed for '${region}' (${err.message}); retrying in chunks of 5`);
        for (let j = 0; j < batch.length; j += 5) {
          try {
            const rows = await this.fetchBatchGraphQLMetrics(batch.slice(j, j + 5), region);
            allMetrics.push(...rows);
          } catch (innerErr) {
            failedSubBatches++;
            logger.warn(`[RankingEngine] Sub-batch ${i + j} skipped: ${innerErr.message}`);
          }
          await Helpers.sleep(250);
        }
      }
      if (i + batchSize < candidates.length) {
        await Helpers.sleep(150);
      }
    }

    // 3. Disqualify anomalous/bot accounts and clear any stale ranks
    const flagged = allMetrics.filter((u) => u.isSpamAnomaly).map((u) => u.username);
    if (flagged.length > 0) {
      await User.updateMany(
        { username: { $in: flagged } },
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

    // 4. Filter legitimate qualified developers
    const qualifiedPool = allMetrics.filter(
      (u) => !u.isSpamAnomaly && u.githubId && (u.followers || 0) >= minFollowersGate
    );

    if (qualifiedPool.length === 0) {
      throw new Error(`No qualified candidates found for '${region}' (fetched=${allMetrics.length}, failedSubBatches=${failedSubBatches})`);
    }

    // 5. 3-category ranking with follower tie-breaker
    const byAll = [...qualifiedPool].sort(
      (a, b) => (b.totalContributions || 0) - (a.totalContributions || 0) || (b.followers || 0) - (a.followers || 0)
    );
    const byPublic = [...qualifiedPool].sort(
      (a, b) => (b.publicContributions || 0) - (a.publicContributions || 0) || (b.followers || 0) - (a.followers || 0)
    );
    const byCommits = [...qualifiedPool].sort(
      (a, b) => (b.totalCommits || 0) - (a.totalCommits || 0) || (b.followers || 0) - (a.followers || 0)
    );

    const rankAllMap = new Map(byAll.map((u, idx) => [u.username, idx + 1]));
    const rankPublicMap = new Map(byPublic.map((u, idx) => [u.username, idx + 1]));
    const rankCommitsMap = new Map(byCommits.map((u, idx) => [u.username, idx + 1]));

    const topRanked = byAll.slice(0, topQuota).map((u) => {
      const countryRankAll = rankAllMap.get(u.username);
      const countryRankPublic = rankPublicMap.get(u.username);
      const countryRankCommits = rankCommitsMap.get(u.username);
      return {
        ...u,
        rank: countryRankAll,
        countryRank: countryRankAll,
        countryRankAll,
        countryRankPublic,
        countryRankCommits,
        dataQuality: 'verified',
      };
    });

    // Clear stale ranks for users in this region who dropped out of Top 256
    const rankedUsernames = topRanked.map((u) => u.username);
    await User.updateMany(
      {
        location: { $regex: region, $options: 'i' },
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

    const minimumFollowers = Math.max(
      minFollowersGate,
      Math.min(...topRanked.map((u) => u.followers))
    );

    // 6. Save immutable RankingSnapshot
    const snapshot = await RankingSnapshot.create({
      region,
      regionKey,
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

    // 7. Single atomic bulkWrite using real GitHub databaseId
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
      await User.bulkWrite(bulkOps, { ordered: false });
    }

    const durationSec = Math.round((Date.now() - startTime) / 1000);
    logger.info(`[RankingEngine] Snapshot complete for '${region}' in ${durationSec}s (ranked=${topRanked.length}, flagged=${flagged.length}, minFollowers=${minimumFollowers}, failedSubBatches=${failedSubBatches})`);

    return { snapshot, topRanked, flagged };
  }

  /**
   * Recalculate regional rankings for all active users located in a region.
   * Runs natively on MongoDB without relying on any 3rd party site.
   * @param {string} region - Region/Country name
   * @returns {Promise<{ country: string, usersUpdated: number }>}
   */
  async recalculateAllRegionalRanks(region = 'Pakistan') {
    const cleanRegion = region.trim();
    logger.info(`🔄 [GitHubRankingService] Recalculating native regional ranks for '${cleanRegion}'...`);

    const users = await User.find({
      location: { $regex: cleanRegion, $options: 'i' },
      isActive: true,
      accountType: { $ne: 'Organization' },
    }).select('_id username totalContributions publicContributions totalCommits followers');

    if (!users || users.length === 0) {
      return { country: cleanRegion, usersUpdated: 0 };
    }

    const MIN_FOLLOWERS = 70;
    const disqualifiedIds = [];
    const qualifiedUsers = [];

    for (const u of users) {
      if (this.isSpamAnomaly(u) || (u.followers || 0) < MIN_FOLLOWERS) {
        disqualifiedIds.push(u._id);
      } else {
        qualifiedUsers.push(u);
      }
    }

    if (disqualifiedIds.length > 0) {
      await User.updateMany(
        { _id: { $in: disqualifiedIds } },
        {
          $set: {
            countryRank: null,
            countryRankAll: null,
            countryRankPublic: null,
            countryRankCommits: null,
          },
        }
      );
    }

    // Do not assign synthetic national ranks from a partial local DB subset
    if (qualifiedUsers.length < 100) {
      logger.warn(`⚠️ [GitHubRankingService] Skipping full regional recalculation for '${cleanRegion}' (only ${qualifiedUsers.length} qualified users in DB; minimum 100 required).`);
      return { country: cleanRegion, usersUpdated: disqualifiedIds.length };
    }

    // Rank across the 3 categories (Top 256 only):
    // (A) All contributions
    const sortedAll = [...qualifiedUsers].sort((a, b) => {
      const diff = (b.totalContributions || 0) - (a.totalContributions || 0);
      if (diff !== 0) return diff;
      return (b.followers || 0) - (a.followers || 0);
    });
    const rankAllMap = new Map();
    sortedAll.slice(0, 256).forEach((u, idx) => rankAllMap.set(u._id.toString(), idx + 1));

    // (B) Public contributions
    const sortedPublic = [...qualifiedUsers].sort((a, b) => {
      const diff = (b.publicContributions || 0) - (a.publicContributions || 0);
      if (diff !== 0) return diff;
      return (b.followers || 0) - (a.followers || 0);
    });
    const rankPublicMap = new Map();
    sortedPublic.slice(0, 256).forEach((u, idx) => rankPublicMap.set(u._id.toString(), idx + 1));

    // (C) Commits
    const sortedCommits = [...qualifiedUsers].sort((a, b) => {
      const diff = (b.totalCommits || 0) - (a.totalCommits || 0);
      if (diff !== 0) return diff;
      return (b.followers || 0) - (a.followers || 0);
    });
    const rankCommitsMap = new Map();
    sortedCommits.slice(0, 256).forEach((u, idx) => rankCommitsMap.set(u._id.toString(), idx + 1));

    const bulkOps = qualifiedUsers.map((u) => {
      const idStr = u._id.toString();
      const countryRankAll = rankAllMap.get(idStr) || null;
      const countryRankPublic = rankPublicMap.get(idStr) || null;
      const countryRankCommits = rankCommitsMap.get(idStr) || null;
      const countryRank = countryRankAll;

      return {
        updateOne: {
          filter: { _id: u._id },
          update: {
            $set: {
              countryRankAll,
              countryRankPublic,
              countryRankCommits,
              countryRank,
            },
          },
        },
      };
    });

    if (bulkOps.length > 0) {
      await User.bulkWrite(bulkOps);
      logger.info(`✅ [GitHubRankingService] Recalculated native ranks for ${bulkOps.length} users in '${cleanRegion}'`);
    }

    return {
      country: cleanRegion,
      usersUpdated: bulkOps.length,
    };
  }

  /**
   * Calculate a single user's ranks dynamically against the regional cohort in MongoDB
   * or retrieve verified snapshot ranks.
   * @param {string|object} userOrUsername
   * @param {string} [countryName]
   * @returns {Promise<object|null>}
   */
  async calculateUserRanks(userOrUsername, countryName = null) {
    let user;
    if (typeof userOrUsername === 'string') {
      user = await User.findOne({ username: userOrUsername.toLowerCase() });
    } else {
      user = userOrUsername;
    }

    if (!user) return null;

    const locationStr = countryName || user.location;
    const cleanCountry = Helpers.normalizeCountry(locationStr);
    if (!cleanCountry) return null;

    const regionKey = cleanCountry.toLowerCase().trim().replace(/\s+/g, '_');
    const uLower = (user.username || '').toLowerCase();
    const MIN_FOLLOWERS_THRESHOLD = 70;

    // 0. Disqualify script/commit-loop anomalies and accounts below minimum follower threshold
    if (this.isSpamAnomaly(user)) {
      return {
        country: cleanCountry,
        countryRank: null,
        countryRankAll: null,
        countryRankPublic: null,
        countryRankCommits: null,
        isRanked: false,
        reason: 'flagged_anomalous_activity',
      };
    }

    if ((user.followers || 0) < MIN_FOLLOWERS_THRESHOLD) {
      return {
        country: cleanCountry,
        countryRank: null,
        countryRankAll: null,
        countryRankPublic: null,
        countryRankCommits: null,
        isRanked: false,
        reason: 'below_follower_threshold',
      };
    }

    // 1. Check if user exists in the latest authoritative RankingSnapshot
    try {
      const latestSnapshot = await RankingSnapshot.getLatestForRegion(regionKey);
      if (latestSnapshot && latestSnapshot.rankings && latestSnapshot.rankings.length > 0) {
        const cleanRankings = latestSnapshot.rankings.filter(r => !this.isSpamAnomaly(r));
        const match = cleanRankings.find(r => r.username.toLowerCase() === uLower);
        if (match) {
          return {
            country: cleanCountry,
            countryRank: match.countryRankAll || match.rank,
            countryRankAll: match.countryRankAll || match.rank,
            countryRankPublic: match.countryRankPublic || match.rank,
            countryRankCommits: match.countryRankCommits || match.rank,
            isRanked: true,
            dataSource: 'Commity Autonomous Engine (GitHub GraphQL Snapshot)',
          };
        }

        // Only evaluate cohort placement when snapshot covers a representative Top-100+ regional pool
        const minSnapFollowers = Math.max(MIN_FOLLOWERS_THRESHOLD, latestSnapshot.minimumFollowers || 0);
        if (cleanRankings.length >= 100 && (user.followers || 0) >= minSnapFollowers) {
          const totalContribs = user.totalContributions || 0;
          const publicContribs = user.publicContributions || 0;
          const totalCommits = user.totalCommits || 0;

          const moreTotal = cleanRankings.filter(r => (r.totalContributions || 0) > totalContribs).length;
          const countryRankAll = moreTotal + 1;

          if (countryRankAll <= 256) {
            const morePublic = cleanRankings.filter(r => (r.publicContributions || 0) > publicContribs).length;
            const moreCommits = cleanRankings.filter(r => (r.totalCommits || 0) > totalCommits).length;

            return {
              country: cleanCountry,
              countryRank: countryRankAll,
              countryRankAll,
              countryRankPublic: Math.min(morePublic + 1, 256),
              countryRankCommits: Math.min(moreCommits + 1, 256),
              isRanked: true,
              dataSource: 'Commity Autonomous Engine (GitHub GraphQL Cohort Match)',
            };
          }
        }

        // Outside Top 256 or unverified by full regional snapshot -> Unranked
        return {
          country: cleanCountry,
          countryRank: null,
          countryRankAll: null,
          countryRankPublic: null,
          countryRankCommits: null,
          isRanked: false,
          reason: 'outside_top_256',
        };
      }
    } catch (snapshotErr) {
      logger.warn(`Notice reading snapshot for rank check: ${snapshotErr.message}`);
    }

    // 2. If the user already has verified authoritative ranks stored in the database, preserve them
    // ONLY if they pass anti-spam, follower threshold, and Top 256 bounds.
    let existingUser = null;
    if (user._id) {
      existingUser = user;
    } else if (uLower) {
      existingUser = await User.findOne({ username: uLower }).select('countryRank countryRankAll countryRankPublic countryRankCommits followers totalContributions totalCommits');
    }

    if (
      existingUser &&
      existingUser.countryRankAll &&
      existingUser.countryRankAll <= 256 &&
      existingUser.countryRankPublic &&
      existingUser.countryRankCommits &&
      !this.isSpamAnomaly(existingUser) &&
      (existingUser.followers || 0) >= MIN_FOLLOWERS_THRESHOLD
    ) {
      return {
        country: cleanCountry,
        countryRank: existingUser.countryRank || existingUser.countryRankAll,
        countryRankAll: existingUser.countryRankAll,
        countryRankPublic: existingUser.countryRankPublic,
        countryRankCommits: existingUser.countryRankCommits,
        isRanked: true,
        dataSource: 'Commity Verified National Rank',
      };
    }

    // 3. Never fabricate national ranks (#1 PK, etc.) from a partial local MongoDB countDocuments().
    return {
      country: cleanCountry,
      countryRank: null,
      countryRankAll: null,
      countryRankPublic: null,
      countryRankCommits: null,
      isRanked: false,
      reason: 'unranked',
    };
  }
}

module.exports = new GitHubRankingService();
