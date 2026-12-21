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
   * Matches committers.top anti-spam principles plus contribution sanity checks.
   */
  isSpamAnomaly(user) {
    if (!user) return false;
    const commits = user.totalCommits || 0;
    const total = user.totalContributions || 0;
    const followers = user.followers || 0;
    return (commits > 30000 && followers < 200) || total > 200000;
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
   * Step 3: Full End-to-End Ranking Pipeline (committers.top architecture):
   * Candidate Discovery -> GraphQL Metrics -> Sort by Contributions -> Rank Top N -> Save Snapshot & Users.
   * @param {string} region - Region name (e.g. "Pakistan", "United States")
   * @param {object} options - Execution options
   * @returns {Promise<RankingSnapshot>}
   */
  async generateRegionalRanking(region = 'Pakistan', options = {}) {
    const startTime = Date.now();
    const candidateLimit = options.candidateLimit || 30;
    const topQuota = options.topQuota || 256;
    const regionKey = (options.regionKey || region).toLowerCase().trim().replace(/\s+/g, '_');

    logger.info(`🚀 [GitHubRankingService] Starting authentic ranking generation for '${region}' (Pool: ${candidateLimit}, Quota: ${topQuota})`);

    // 1. Discover individual candidates ordered by followers
    const { totalUsersFound, candidates } = await this.discoverCandidates(region, { limit: candidateLimit });
    logger.info(`📊 Discovered ${candidates.length} candidates for '${region}' (Total in region: ${totalUsersFound.toLocaleString()})`);

    // 2. Fetch verified GraphQL contributions in throttled batches
    const candidatePool = [];
    const batchSize = 5;

    for (let i = 0; i < candidates.length; i += batchSize) {
      const batch = candidates.slice(i, i + batchSize);
      const batchResults = await Promise.allSettled(
        batch.map(c => this.fetchCandidateMetrics(c.username))
      );

      for (const res of batchResults) {
        if (res.status === 'fulfilled' && res.value && res.value.totalContributions >= 0 && !this.isSpamAnomaly(res.value)) {
          candidatePool.push(res.value);
        }
      }

      // Friendly rate-limit pause between batches
      if (i + batchSize < candidates.length) {
        await Helpers.sleep(200);
      }
    }

    // 3. Multi-Category Native Sorting (All, Public, Commits)
    // (A) All contributions: totalContributions DESC, then followers DESC
    const sortedAll = [...candidatePool].sort((a, b) => {
      const diff = (b.totalContributions || 0) - (a.totalContributions || 0);
      if (diff !== 0) return diff;
      return (b.followers || 0) - (a.followers || 0);
    });
    const rankAllMap = new Map();
    sortedAll.forEach((u, idx) => rankAllMap.set(u.username.toLowerCase(), idx + 1));

    // (B) Public contributions: publicContributions DESC, then followers DESC
    const sortedPublic = [...candidatePool].sort((a, b) => {
      const diff = (b.publicContributions || 0) - (a.publicContributions || 0);
      if (diff !== 0) return diff;
      return (b.followers || 0) - (a.followers || 0);
    });
    const rankPublicMap = new Map();
    sortedPublic.forEach((u, idx) => rankPublicMap.set(u.username.toLowerCase(), idx + 1));

    // (C) Commits: totalCommits DESC, then followers DESC
    const sortedCommits = [...candidatePool].sort((a, b) => {
      const diff = (b.totalCommits || 0) - (a.totalCommits || 0);
      if (diff !== 0) return diff;
      return (b.followers || 0) - (a.followers || 0);
    });
    const rankCommitsMap = new Map();
    sortedCommits.forEach((u, idx) => rankCommitsMap.set(u.username.toLowerCase(), idx + 1));

    // 4. Assign 3-tier authentic regional ranks
    const rankedCandidates = sortedAll.slice(0, topQuota).map((user) => {
      const uLower = user.username.toLowerCase();
      const countryRankAll = rankAllMap.get(uLower) || null;
      const countryRankPublic = rankPublicMap.get(uLower) || null;
      const countryRankCommits = rankCommitsMap.get(uLower) || null;
      return {
        ...user,
        rank: countryRankAll,
        countryRank: countryRankAll,
        countryRankAll,
        countryRankPublic,
        countryRankCommits,
      };
    });

    const minimumFollowers = rankedCandidates.length > 0
      ? rankedCandidates[rankedCandidates.length - 1].followers
      : 0;

    // 5. Upsert verified user records into MongoDB User collection
    let upsertedCount = 0;
    for (const cand of rankedCandidates) {
      try {
        await User.findOneAndUpdate(
          { username: cand.username },
          {
            $set: {
              name: cand.name,
              avatarUrl: cand.avatarUrl,
              htmlUrl: cand.htmlUrl,
              location: cand.location || region,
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
              contributionStreak: cand.contributionStreak,
              longestStreak: cand.longestStreak,
              topLanguages: cand.topLanguages,
              countryRank: cand.countryRank,
              countryRankAll: cand.countryRankAll,
              countryRankPublic: cand.countryRankPublic,
              countryRankCommits: cand.countryRankCommits,
              accountType: 'User',
              contributionSource: 'github_graphql',
              dataQuality: 'verified',
              statsUpdatedAt: new Date(),
              lastFetchedAt: new Date(),
              isActive: true,
            },
            $setOnInsert: {
              githubId: cand.githubId || (Date.now() + Math.floor(Math.random() * 100000)),
              githubCreatedAt: new Date('2020-01-01'),
              githubUpdatedAt: new Date(),
            }
          },
          { upsert: true, new: true }
        );
        upsertedCount++;
      } catch (upsertErr) {
        logger.warn(`Notice updating candidate @${cand.username}: ${upsertErr.message}`);
      }
    }

    // 6. Save immutable RankingSnapshot
    const snapshotRankings = rankedCandidates.map(c => ({
      rank: c.rank,
      countryRankAll: c.countryRankAll,
      countryRankPublic: c.countryRankPublic,
      countryRankCommits: c.countryRankCommits,
      username: c.username,
      name: c.name,
      avatarUrl: c.avatarUrl,
      location: c.location || region,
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
    }));

    const snapshot = new RankingSnapshot({
      region,
      regionKey,
      period: 'weekly',
      generatedAt: new Date(),
      totalUsersFound,
      minimumFollowers,
      candidatesConsidered: candidatePool.length,
      usersRanked: snapshotRankings.length,
      cadence: '7-Day Weekly Snapshots',
      dataSource: 'Commity Autonomous Engine (GitHub GraphQL)',
      rankings: snapshotRankings,
    });

    await snapshot.save();

    const durationSec = Math.round((Date.now() - startTime) / 1000);
    logger.info(`✅ [GitHubRankingService] Successfully generated snapshot for '${region}' in ${durationSec}s: Ranked ${snapshotRankings.length} developers, Min followers: ${minimumFollowers}`);

    return snapshot;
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
