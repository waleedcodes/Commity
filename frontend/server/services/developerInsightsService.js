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
        const totalCalendarContribs = weekdayContribs + weekendContribs;

        // 2. Repository portfolio audit (only original, non-fork repos for showcase/quality checks)
        const now = Date.now();
        const originalRepos = repos.filter((r) => !r.fork);
        const activeOriginalRepos = originalRepos.filter((r) => !r.archived);

        const missingDescription = activeOriginalRepos
          .filter((r) => !r.description || !r.description.trim())
          .map((r) => ({ name: r.name, htmlUrl: r.htmlUrl }));

        const missingLicense = activeOriginalRepos
          .filter((r) => !r.license)
          .map((r) => ({ name: r.name, htmlUrl: r.htmlUrl }));

        const missingTopics = activeOriginalRepos
          .filter((r) => !Array.isArray(r.topics) || r.topics.length === 0)
          .map((r) => ({ name: r.name, htmlUrl: r.htmlUrl }));

        const staleOriginalRepos = activeOriginalRepos
          .filter((r) => {
            const pushed = r.pushedAt ? new Date(r.pushedAt).getTime() : 0;
            return pushed > 0 && now - pushed > 365 * MS_PER_DAY;
          })
          .map((r) => ({
            name: r.name,
            htmlUrl: r.htmlUrl,
            pushedAt: r.pushedAt,
            daysSincePush: Math.round((now - new Date(r.pushedAt).getTime()) / MS_PER_DAY),
          }));

        // Rank showcase candidates by real stars + metadata completeness + freshness
        const showcaseCandidates = [...activeOriginalRepos]
          .map((r) => {
            const checks = [
              Boolean(r.description && r.description.trim()),
              Boolean(r.license),
              Array.isArray(r.topics) && r.topics.length > 0,
              Boolean(r.homepage && r.homepage.trim()),
            ];
            const completenessPct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
            const score = (r.stargazersCount || 0) * 3 + (r.forksCount || 0) * 2 + completenessPct * 0.2;
            return {
              name: r.name,
              description: r.description || null,
              language: r.language || null,
              license: r.license || null,
              topics: (r.topics || []).slice(0, 5),
              homepage: r.homepage || null,
              stargazersCount: r.stargazersCount || 0,
              forksCount: r.forksCount || 0,
              pushedAt: r.pushedAt,
              htmlUrl: r.htmlUrl,
              completenessPct,
              _score: score,
            };
          })
          .sort((a, b) => b._score - a._score)
          .slice(0, 3)
          .map(({ _score, ...rest }) => rest);

        // Actionable recommendations (no arbitrary vanity grades)
        const recommendations = [];
        if (missingDescription.length > 0) {
          recommendations.push({
            id: 'missing_descriptions',
            severity: 'warn',
            title: `${missingDescription.length} active original ${missingDescription.length === 1 ? 'repo lacks' : 'repos lack'} a description`,
            action: 'Add concise 1-sentence descriptions so visitors & search can understand each project immediately.',
