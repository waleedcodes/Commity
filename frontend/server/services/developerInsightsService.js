const GitHubService = require('./githubService');
const CacheManager = require('../utils/cache');
const { CACHE_KEYS } = require('../config/constants');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

class DeveloperInsightsService {
  /**
   * Compute verified engineering signals & portfolio repository audit
   * directly from real GitHub profile, 365-day calendar, and repository metadata.
   */
  static async getUserAudit(user) {
    const username = (user.username || user.login || '').toLowerCase();
    const cacheKey = CacheManager.generateKey('user_audit', username);

    return CacheManager.getOrSet(
      CACHE_KEYS.USER_ANALYTICS,
      cacheKey,
      async () => {
        const gh = new GitHubService();
        let calendar = Array.isArray(user.contributionCalendar) ? user.contributionCalendar : [];

        const [repos, liveContribs] = await Promise.all([
          gh.getUserRepositories(username, { type: 'owner', per_page: 100 }).catch(() => []),
          calendar.length === 0
            ? gh.getUserContributions(username).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (calendar.length === 0 && Array.isArray(liveContribs?.contributionCalendar)) {
          calendar = liveContribs.contributionCalendar;
        }

        const total = user.totalContributions || liveContribs?.totalContributions || 0;
        const publicTotal = user.publicContributions || liveContribs?.publicContributions || 0;
        const pullRequests = user.totalPullRequests || liveContribs?.totalPullRequests || 0;
        const codeReviews = user.totalReviews || liveContribs?.totalReviews || 0;
        const issuesOpened = user.totalIssues || liveContribs?.totalIssues || 0;
        const collabEvents = pullRequests + codeReviews;

        // 1. 52-week / 365-day consistency breakdown
        let activeDays365 = 0;
        let weekdayContribs = 0;
        let weekendContribs = 0;
        let peakDay = { date: null, count: 0 };
        const weeklyTotals = [];

        for (let i = 0; i < calendar.length; i += 7) {
          const weekSlice = calendar.slice(i, i + 7);
          let weekSum = 0;
          for (const day of weekSlice) {
            const count = day?.contributionCount ?? day?.count ?? 0;
            const dateStr = day?.date ? new Date(day.date).toISOString().slice(0, 10) : null;
            weekSum += count;
            if (count > 0) activeDays365 += 1;
            if (count > peakDay.count) {
              peakDay = { date: dateStr, count };
            }
            if (dateStr) {
              const dow = new Date(dateStr).getUTCDay();
              if (dow === 0 || dow === 6) weekendContribs += count;
              else weekdayContribs += count;
            }
          }
          weeklyTotals.push(weekSum);
        }

        const totalWeeks = weeklyTotals.length || 52;
        const activeWeeks52 = weeklyTotals.filter((w) => w > 0).length;
