// [Commity Phase 2: Implement] userService.js
const User = require('../models/User');
const Analytics = require('../models/Analytics');
const logger = require('../utils/logger');
const Helpers = require('../utils/helpers');
const CommittersService = require('./committersService');
const { ErrorFactory } = require('../middleware/errorHandler');

// Share concurrent GitHub syncs for the same username to avoid rate-limit waste and E11000 races
const inflightSyncs = new Map();

class UserService {
  
  /**
   * Create or update user in database
   * @param {object} userData - User data from GitHub API
   * @returns {Promise<User>} User document
   */
  async createOrUpdateUser(userData) {
    try {
      // Auto-enrich with authoritative regional ranks using Commity native engine
      const GitHubRankingService = require('./githubRankingService');
      if (GitHubRankingService.isSpamAnomaly(userData)) {
        userData.dataQuality = 'unverified';
        userData.countryRankAll = null;
        userData.countryRankPublic = null;
        userData.countryRankCommits = null;
        userData.countryRank = null;
      } else if (userData.username && userData.location) {
        try {
          const countryName = Helpers.normalizeCountry(userData.location);
          if (countryName) {
            const official = await GitHubRankingService.calculateUserRanks(userData, countryName);
            if (official && official.isRanked) {
              userData.countryRankAll = official.countryRankAll;
              userData.countryRankPublic = official.countryRankPublic;
              userData.countryRankCommits = official.countryRankCommits;
              userData.countryRank = official.countryRank;
            } else if (official && official.isRanked === false) {
              userData.countryRankAll = null;
              userData.countryRankPublic = null;
              userData.countryRankCommits = null;
              userData.countryRank = null;
            }
          }
        } catch (e) {
          // ignore rank lookup error and proceed
        }
      }

      const existingUser = await User.findOne({ 
        $or: [
          { githubId: userData.githubId },
          { username: userData.username }
        ]
      });

      if (existingUser) {
        // Preserve authoritative regional ranks ONLY if rank check wasn't explicitly resolved as unranked
        if (userData.countryRankAll === undefined && existingUser.countryRankAll) {
          userData.countryRankAll = existingUser.countryRankAll;
          userData.countryRankPublic = existingUser.countryRankPublic;
          userData.countryRankCommits = existingUser.countryRankCommits;
          userData.countryRank = existingUser.countryRank;
        }
        // Update existing user
        Object.assign(existingUser, userData);
        existingUser.lastFetchedAt = new Date();
        await existingUser.save();
        
        logger.info(`Updated user: ${userData.username}`);
        return existingUser;
      } else {
        // Create new user
        const newUser = new User({
          ...userData,
          lastFetchedAt: new Date(),
        });
        
        await newUser.save();
        logger.info(`Created new user: ${userData.username}`);
        return newUser;
      }
    } catch (error) {
      // Handle concurrent insert race condition (E11000 on githubId/username) gracefully
      if (error && error.code === 11000) {
        try {
          const racedUser = await User.findOne({
            $or: [
              ...(userData.githubId ? [{ githubId: userData.githubId }] : []),
              ...(userData.username ? [{ username: String(userData.username).toLowerCase() }] : []),
            ],
          });
          if (racedUser) {
            if (userData.countryRankAll === undefined && racedUser.countryRankAll) {
              userData.countryRankAll = racedUser.countryRankAll;
              userData.countryRankPublic = racedUser.countryRankPublic;
              userData.countryRankCommits = racedUser.countryRankCommits;
              userData.countryRank = racedUser.countryRank;
            }
            Object.assign(racedUser, userData);
            racedUser.lastFetchedAt = new Date();
            await racedUser.save();
            logger.info(`Resolved concurrent save for user: ${userData.username}`);
            return racedUser;
          }
        } catch (retryErr) {
          logger.error(`Retry after E11000 failed for ${userData.username}:`, retryErr.message);
        }
      }
      logger.error(`Error creating/updating user ${userData.username}:`, error.message);
      throw ErrorFactory.database(`Failed to save user data: ${error.message}`);
    }
  }

  /**
   * Bulk update multiple users
   * @param {string[]} usernames - Array of GitHub usernames
   * @param {object} options - Update options
   * @returns {Promise<object>} Update results
   */
  async bulkUpdateUsers(usernames, options = {}) {
    const { forceUpdate = false, includeRepos = true, includeEvents = true } = options;
    
    const results = {
      success: [],
      failed: [],
      skipped: [],
      total: usernames.length,
    };

    const GitHubService = require('./githubService');
    const githubService = new GitHubService();

    for (const username of usernames) {
      try {
        // Check if user needs update
        if (!forceUpdate) {
          const existingUser = await User.findByUsername(username);
          if (existingUser && this._isRecentlyUpdated(existingUser)) {
            results.skipped.push({
              username,
              reason: 'Recently updated',
              lastUpdate: existingUser.lastFetchedAt,
            });
            continue;
          }
        }

        // Fetch user profile first to verify account type
        const profile = await githubService.getUserProfile(username);
        const isOrg = profile.type === 'Organization' || profile.accountType === 'Organization';

        // Only query user contributions if not an organization
        const [contributions, languages] = await Promise.all([
          isOrg ? Promise.resolve(null) : githubService.getUserContributions(username).catch(() => null),
          githubService.getUserLanguages(username).catch(() => null),
        ]);

        // Merge data
        const userData = {
          ...profile,
          accountType: isOrg ? 'Organization' : 'User',
          ...(contributions && {
            totalContributions: contributions.totalContributions || 0,
            publicContributions: contributions.publicContributions || contributions.totalContributions || 0,
            privateContributions: contributions.privateContributions || 0,
            totalCommits: contributions.totalCommits || 0,
            totalPullRequests: contributions.totalPullRequests || 0,
            totalIssues: contributions.totalIssues || 0,
            totalReviews: contributions.totalReviews || 0,
            contributionStreak: contributions.contributionStreak || 0,
            longestStreak: contributions.longestStreak || 0,
            contributionCalendar: contributions.contributionCalendar || [],
          }),
          ...(languages && { topLanguages: languages.slice(0, 10) }),
        };

        // Update user
        const user = await this.createOrUpdateUser(userData);
        await user.updateRank('totalContributions');

        results.success.push({
          username,
          userId: user._id,
          rank: user.globalRank,
        });

        // Add delay to respect rate limits
        await Helpers.sleep(100);

      } catch (error) {
        results.failed.push({
          username,
          error: error.message,
          statusCode: error.statusCode,
        });
        logger.warn(`Failed to update user ${username}: ${error.message}`);
      }
    }

    logger.info(`Bulk update completed: ${results.success.length} success, ${results.failed.length} failed, ${results.skipped.length} skipped`);
    return results;
  }

  /**
   * Calculate user analytics for a specific period
   * @param {string} userId - User ID
   * @param {string} period - Analytics period
   * @param {Date} startDate - Start date
   * @param {Date} endDate - End date
   * @returns {Promise<Analytics>} Analytics document
   */
  async calculateUserAnalytics(userId, period, startDate, endDate) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw ErrorFactory.notFound('User not found');
      }

      // Check if analytics already exist for this period
      const existingAnalytics = await Analytics.findOne({
        userId,
        period,
        startDate,
        endDate,
      });

      if (existingAnalytics && this._isRecentlyCalculated(existingAnalytics)) {
        return existingAnalytics;
      }

      // Calculate analytics
      const GitHubService = require('./githubService');
      const githubService = new GitHubService();

      const [events, repositories, languages] = await Promise.all([
        githubService.getUserEvents(user.username, { per_page: 100 }).catch(() => []),
        githubService.getUserRepositories(user.username, { type: 'owner' }).catch(() => []),
        githubService.getUserLanguages(user.username).catch(() => []),
      ]);

      // Filter events by date range
      const filteredEvents = events.filter(event => {
        const eventDate = new Date(event.createdAt);
        return eventDate >= startDate && eventDate <= endDate;
      });

      // Calculate contribution metrics
      const contributions = this._calculateContributions(filteredEvents);
      const repositoryMetrics = this._calculateRepositoryMetrics(repositories, startDate, endDate);
      const activityPatterns = this._calculateActivityPatterns(filteredEvents);
      const collaborationMetrics = this._calculateCollaborationMetrics(filteredEvents, repositories);

      const analyticsData = {
        userId,
        githubUsername: user.username,
        username: user.username,
        date: startDate,
        period,
        startDate,
        endDate,
        commits: contributions.commits || 0,
        pullRequests: contributions.pullRequests || 0,
        issues: contributions.issues || 0,
        reviews: contributions.reviews || 0,
        contributions,
        repositories: repositoryMetrics,
        languages: languages.map(lang => ({
          name: lang.name,
          bytes: lang.bytes,
          percentage: lang.percentage,
          commits: 0,
        })),
        activityPatterns,
        collaboration: collaborationMetrics,
        performance: {
          averageCommitsPerDay: contributions.commits / Math.max(1, this._getDaysBetween(startDate, endDate)),
          averagePRsPerWeek: contributions.pullRequests / Math.max(1, this._getWeeksBetween(startDate, endDate)),
          averageIssuesPerMonth: contributions.issues / Math.max(1, this._getMonthsBetween(startDate, endDate)),
        },
        lastCalculatedAt: new Date(),
      };

      // Save or update analytics
      if (existingAnalytics) {
        Object.assign(existingAnalytics, analyticsData);
        await existingAnalytics.save();
        return existingAnalytics;
      } else {
        const analytics = new Analytics(analyticsData);
        await analytics.save();
        return analytics;
      }

    } catch (error) {
      logger.error(`Error calculating analytics for user ${userId}:`, error.message);
      throw ErrorFactory.internal(`Failed to calculate analytics: ${error.message}`);
    }
  }

  /**
   * Get user leaderboard position for different categories
   * @param {string} userId - User ID
   * @returns {Promise<object>} Leaderboard positions
   */
  async getUserLeaderboardPositions(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw ErrorFactory.notFound('User not found');
      }

      const categories = ['totalCommits', 'followers', 'publicRepos', 'totalContributions'];
      const positions = {};

      const total = await User.countDocuments({ isActive: true });
      // NOTE: these ranks are within our indexed DB subset only — NOT global ranks.
      // Minimum threshold to return any rank at all.
      const MIN_USERS = 5;

      for (const category of categories) {
        if (total < MIN_USERS) {
          positions[category] = {
            rank: null,
            total,
            percentile: null,
            value: user[category],
            note: 'Not enough indexed users for meaningful ranking',
          };
          continue;
        }

        const rank = await User.countDocuments({
          [category]: { $gt: user[category] },
          isActive: true,
        }) + 1;

        const percentile = Math.round((1 - (rank - 1) / total) * 100);

        positions[category] = {
          rank,
          total,
          percentile,
          value: user[category],
          context: 'db_indexed_only',
        };
      }

      return positions;
    } catch (error) {
      logger.error(`Error getting leaderboard positions for user ${userId}:`, error.message);
      throw error;
    }
  }

  /**
   * Update user's contribution streak
   * @param {string} userId - User ID
   * @returns {Promise<object>} Streak information
   */
  async updateContributionStreak(userId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw ErrorFactory.notFound('User not found');
      }

      const contributionCalendar = user.contributionCalendar || [];
      if (contributionCalendar.length === 0) {
        return { current: 0, longest: 0 };
      }

      // Sort calendar by date
      const sortedCalendar = contributionCalendar.sort((a, b) => new Date(a.date) - new Date(b.date));
      
      let currentStreak = 0;
      let longestStreak = 0;
      let tempStreak = 0;

      // Calculate streaks
      for (let i = sortedCalendar.length - 1; i >= 0; i--) {
        const day = sortedCalendar[i];
        
        if (day.contributionCount > 0) {
          tempStreak++;
          if (i === sortedCalendar.length - 1) {
            currentStreak = tempStreak;
          }
        } else {
          if (tempStreak > longestStreak) {
            longestStreak = tempStreak;
          }
          tempStreak = 0;
          if (i === sortedCalendar.length - 1) {
            currentStreak = 0;
          }
        }
      }

      // Final check for longest streak
      if (tempStreak > longestStreak) {
        longestStreak = tempStreak;
      }

      // Update user
      user.contributionStreak = currentStreak;
      user.longestStreak = longestStreak;
      await user.save();

      return {
        current: currentStreak,
        longest: longestStreak,
      };
    } catch (error) {
      logger.error(`Error updating contribution streak for user ${userId}:`, error.message);
      throw error;
    }
  }

  /**
   * Check if user data was recently updated (Weekly snapshot cadence: 7 days)
   */
  isRecentlyUpdated(user) {
    const syncDays = parseInt(process.env.USER_SYNC_INTERVAL_DAYS, 10) || 7;
    const threshold = syncDays * 24 * 60 * 60 * 1000;
    return user.lastFetchedAt && (Date.now() - user.lastFetchedAt.getTime()) < threshold;
  }

  /**
   * Check if user data was recently updated (private method for backward compatibility)
   * @private
   */
  _isRecentlyUpdated(user) {
    return this.isRecentlyUpdated(user);
  }

  /**
   * Synchronize single user profile with live GitHub data
   * @param {string} username - GitHub username
   * @param {boolean} force - Force refresh even if within 7-day snapshot window
   * @returns {Promise<User>}
   */
  async syncUserProfile(username, force = false) {
    const normalized = String(username || '').toLowerCase().trim();
    const lockKey = `${normalized}:${force ? 'force' : 'normal'}`;

    if (inflightSyncs.has(lockKey)) {
      return inflightSyncs.get(lockKey);
    }

    const work = (async () => {
      const existingUser = await User.findByUsername(normalized);
      if (existingUser && !force && this.isRecentlyUpdated(existingUser)) {
        logger.info(`Serving smooth database snapshot for @${normalized} (last synced ${Math.round((Date.now() - existingUser.lastFetchedAt.getTime()) / (1000 * 60 * 60 * 24))}d ago)`);
        return existingUser;
      }

      const GitHubService = require('./githubService');
      const githubService = new GitHubService();

      const profile = await githubService.getUserProfile(normalized);
      const isOrg = profile.type === 'Organization' || profile.accountType === 'Organization';

      const [contributions, languages] = await Promise.all([
        isOrg ? Promise.resolve(null) : githubService.getUserContributions(normalized, force).catch(err => {
          logger.warn(`Failed to fetch contributions for ${normalized}: ${err.message}`);
          return null;
        }),
        githubService.getUserLanguages(normalized).catch(err => {
          logger.warn(`Failed to fetch languages for ${normalized}: ${err.message}`);
          return null;
        }),
      ]);

      const userData = {
        ...profile,
        accountType: isOrg ? 'Organization' : 'User',
        ...(contributions && {
          totalContributions: contributions.totalContributions || 0,
          publicContributions: contributions.publicContributions || contributions.totalContributions || 0,
          privateContributions: contributions.privateContributions || 0,
          totalCommits: contributions.totalCommits || 0,
          totalPullRequests: contributions.totalPullRequests || 0,
          totalIssues: contributions.totalIssues || 0,
          totalReviews: contributions.totalReviews || 0,
          contributionStreak: contributions.contributionStreak || 0,
          longestStreak: contributions.longestStreak || 0,
          contributionCalendar: contributions.contributionCalendar || [],
        }),
        ...(languages && { 
          topLanguages: languages.slice(0, 10).map(lang => ({
            name: lang.name,
            percentage: lang.percentage,
            bytes: lang.bytes,
            color: lang.color || '#f1c40f'
          }))
        }),
        lastFetchedAt: new Date(),
        lastAnalyticsUpdate: new Date()
      };

      const user = await this.createOrUpdateUser(userData);
      await user.updateRank('totalContributions', force);
      return user;
    })();

    inflightSyncs.set(lockKey, work);
    try {
      return await work;
    } finally {
      inflightSyncs.delete(lockKey);
    }
  }

  /**
   * Check if analytics were recently calculated
   * @private
   */
  _isRecentlyCalculated(analytics) {
    const threshold = 30 * 60 * 1000; // 30 minutes
    return analytics.lastCalculatedAt && (Date.now() - analytics.lastCalculatedAt.getTime()) < threshold;
  }

  /**
   * Calculate contributions from events
   * @private
   */
  _calculateContributions(events) {
    const contributions = {
      commits: 0,
      pullRequests: 0,
      issues: 0,
      reviews: 0,
      total: 0,
    };

    events.forEach(event => {
      switch (event.type) {
        case 'PushEvent':
          contributions.commits += event.payload?.commits || 1;
          break;
        case 'PullRequestEvent':
          if (event.payload?.action === 'opened') {
            contributions.pullRequests++;
          }
          break;
        case 'IssuesEvent':
          if (event.payload?.action === 'opened') {
            contributions.issues++;
          }
          break;
        case 'PullRequestReviewEvent':
          contributions.reviews++;
          break;
      }
    });

    contributions.total = contributions.commits + contributions.pullRequests + contributions.issues + contributions.reviews;
    return contributions;
  }

  /**
   * Calculate repository metrics
   * @private
   */
  _calculateRepositoryMetrics(repositories, startDate, endDate) {
    const metrics = {
      created: 0,
      forked: 0,
      starred: 0,
      totalStars: 0,
      totalForks: 0,
    };

    repositories.forEach(repo => {
      if (repo.createdAt >= startDate && repo.createdAt <= endDate) {
        if (repo.fork) {
          metrics.forked++;
        } else {
          metrics.created++;
        }
      }
      
      metrics.totalStars += repo.stargazersCount;
      metrics.totalForks += repo.forksCount;
    });

    return metrics;
  }

  /**
   * Calculate activity patterns
   * @private
   */
  _calculateActivityPatterns(events) {
    const patterns = {
      byHour: Array(24).fill(0).map((_, i) => ({ hour: i, count: 0 })),
      byDayOfWeek: Array(7).fill(0).map((_, i) => ({ day: i, count: 0 })),
      byMonth: Array(12).fill(0).map((_, i) => ({ month: i + 1, count: 0 })),
    };

    events.forEach(event => {
      const date = new Date(event.createdAt);
      
      patterns.byHour[date.getHours()].count++;
      patterns.byDayOfWeek[date.getDay()].count++;
      patterns.byMonth[date.getMonth()].count++;
    });

    return patterns;
  }

  /**
   * Calculate collaboration metrics
   * @private
   */
  _calculateCollaborationMetrics(events, repositories) {
    const uniqueRepos = new Set();
    const uniqueCollaborators = new Set();
    let organizationContributions = 0;
    let openSourceContributions = 0;

    events.forEach(event => {
      if (event.repo) {
        uniqueRepos.add(event.repo.name);
        
        // Check if it's an organization repo (contains a slash and isn't user's own repo)
        if (event.repo.name.includes('/') && !event.repo.name.startsWith(event.actor.login + '/')) {
          organizationContributions++;
        }
      }
    });

    repositories.forEach(repo => {
      if (!repo.private) {
        openSourceContributions++;
      }
    });

    return {
      uniqueRepositories: uniqueRepos.size,
      uniqueCollaborators: uniqueCollaborators.size,
      organizationContributions,
      openSourceContributions,
    };
  }

  /**
   * Helper methods for date calculations
   * @private
   */
  _getDaysBetween(startDate, endDate) {
    return Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
  }

  _getWeeksBetween(startDate, endDate) {
    return Math.ceil(this._getDaysBetween(startDate, endDate) / 7);
  }

  _getMonthsBetween(startDate, endDate) {
    return Math.ceil(this._getDaysBetween(startDate, endDate) / 30);
  }
}

module.exports = UserService;
