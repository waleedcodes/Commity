// [Commity Phase 2: Implement] api.test.js
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/index');
const User = require('../src/models/User');
const RankingSnapshot = require('../src/models/RankingSnapshot');
const Analytics = require('../src/models/Analytics');

jest.setTimeout(15000);

const mockUser1 = {
  _id: '64f000000000000000000001',
  username: 'octocat',
  name: 'The Octocat',
  avatarUrl: 'https://avatars.githubusercontent.com/u/583231?v=4',
  location: 'Pakistan',
  followers: 12500,
  following: 9,
  publicRepos: 8,
  totalCommits: 1420,
  totalContributions: 1850,
  totalPullRequests: 45,
  totalIssues: 12,
  currentStreak: { count: 5, startDate: new Date(), endDate: new Date() },
  longestStreak: { count: 42, startDate: new Date(), endDate: new Date() },
  topLanguages: [{ name: 'JavaScript', percentage: 75 }, { name: 'Ruby', percentage: 25 }],
  rank: 1,
  countryRank: 1,
  globalRank: 1,
  categoryValue: 1850,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  save: jest.fn().mockResolvedValue(true),
  toPublicJSON: function() {
    return {
      id: this._id,
      username: this.username,
      name: this.name,
      avatarUrl: this.avatarUrl,
      location: this.location,
      followers: this.followers,
      following: this.following,
      publicRepos: this.publicRepos,
      totalCommits: this.totalCommits,
      totalContributions: this.totalContributions,
      currentStreak: this.currentStreak,
      longestStreak: this.longestStreak,
      topLanguages: this.topLanguages,
      rank: this.rank,
      createdAt: this.createdAt
    };
  }
};

const mockUser2 = {
  _id: '64f000000000000000000002',
  username: 'torvalds',
  name: 'Linus Torvalds',
  avatarUrl: 'https://avatars.githubusercontent.com/u/1024025?v=4',
  location: 'United States',
  followers: 195000,
  following: 0,
  publicRepos: 12,
  totalCommits: 9267,
  totalContributions: 9500,
  totalPullRequests: 10,
  totalIssues: 2,
  currentStreak: { count: 12, startDate: new Date(), endDate: new Date() },
  longestStreak: { count: 100, startDate: new Date(), endDate: new Date() },
  topLanguages: [{ name: 'C', percentage: 95 }, { name: 'Shell', percentage: 5 }],
  rank: 2,
  countryRank: 1,
  globalRank: 2,
  categoryValue: 9500,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  save: jest.fn().mockResolvedValue(true),
  toPublicJSON: function() {
    return {
      id: this._id,
      username: this.username,
      name: this.name,
      avatarUrl: this.avatarUrl,
      location: this.location,
      followers: this.followers,
      following: this.following,
      publicRepos: this.publicRepos,
      totalCommits: this.totalCommits,
      totalContributions: this.totalContributions,
      currentStreak: this.currentStreak,
      longestStreak: this.longestStreak,
      topLanguages: this.topLanguages,
      rank: this.rank,
      createdAt: this.createdAt
    };
  }
};

const mockSnapshot = {
  region: 'Pakistan',
  regionKey: 'pakistan',
  generatedAt: new Date(),
  usersRanked: 256,
  totalUsersFound: 160760,
  minimumFollowers: 69,
  rankings: [
    { rank: 1, username: 'farhanashrafdev', name: 'Farhan Ashraf', totalContributions: 11299, followers: 2129 }
  ]
};

const mockAnalytics = {
  githubUsername: 'octocat',
  username: 'octocat',
  period: '30d',
  commits: 1420,
  pullRequests: 45,
  issues: 12,
  reviews: 5,
  totalContributions: 1482,
  languageBreakdown: [{ name: 'JavaScript', percentage: 75 }]
};

function createMockQuery(result) {
  const query = {
    sort: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    populate: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(result),
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
    catch(reject) {
      return Promise.resolve(result).catch(reject);
    }
  };
  return query;
}

beforeAll(async () => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/github-analytics', {
        serverSelectionTimeoutMS: 2000,
      });
    }
  } catch (err) {
    // Graceful fallback when remote Atlas cluster is unreachable
  }

  // If MongoDB is not connected, configure resilient mock stubs
  if (mongoose.connection.readyState !== 1) {
    jest.spyOn(User, 'find').mockImplementation(() => createMockQuery([mockUser1, mockUser2]));
    jest.spyOn(User, 'findOne').mockImplementation(() => createMockQuery(mockUser1));
    jest.spyOn(User, 'countDocuments').mockResolvedValue(2);
    jest.spyOn(User, 'distinct').mockResolvedValue(['Pakistan', 'United States', 'Japan']);
    jest.spyOn(User, 'aggregate').mockResolvedValue([
      {
        _id: 'Pakistan',
        count: 2,
        totalContributions: 11350,
        totalCommits: 10687,
        totalPullRequests: 55,
        totalIssues: 14,
        totalRepos: 20,
        totalFollowers: 207500,
        avgCommitsPerUser: 5343,
        avgReposPerUser: 10,
        avgFollowersPerUser: 103750,
      }
    ]);
    jest.spyOn(RankingSnapshot, 'find').mockImplementation(() => createMockQuery([mockSnapshot]));
    jest.spyOn(RankingSnapshot, 'findOne').mockImplementation(() => createMockQuery(mockSnapshot));

    jest.spyOn(Analytics, 'find').mockImplementation(() => createMockQuery([mockAnalytics]));
    jest.spyOn(Analytics, 'findOne').mockImplementation(() => createMockQuery(mockAnalytics));
    jest.spyOn(Analytics, 'aggregate').mockResolvedValue([
      {
        _id: null,
        totalCommits: 1420,
        totalPullRequests: 45,
        totalIssues: 12,
        totalReviews: 5,
        avgCommits: 710
      }
    ]);
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.disconnect();
  }
});

describe('Health Check Endpoint', () => {
  test('GET /health should return structured health payload', async () => {
    const response = await request(app).get('/health');

    expect([200, 503]).toContain(response.status);
    expect(response.body).toHaveProperty('status');
    expect(['ok', 'degraded']).toContain(response.body.status);
    expect(response.body).toHaveProperty('database');
    expect(response.body).toHaveProperty('timestamp');
    expect(response.body).toHaveProperty('uptime');
    expect(response.body).toHaveProperty('environment');
  });
});

describe('API Routes', () => {
  describe('Users API', () => {
    test('GET /api/users should return users list', async () => {
      const response = await request(app)
        .get('/api/users')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message');
    });

    test('GET /api/users/:username should return user profile', async () => {
      const response = await request(app)
        .get('/api/users/octocat')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('username', 'octocat');
    });

    test('GET /api/users with invalid query params should return 400', async () => {
      const response = await request(app)
        .get('/api/users?page=invalid')
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error).toHaveProperty('type', 'ValidationError');
    });

    test('GET /api/users/:username/streak should return streak metrics', async () => {
      const response = await request(app)
        .get('/api/users/octocat/streak')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('currentStreak');
      expect(response.body.data).toHaveProperty('longestStreak');
    });

    test('GET /api/users/:username/wrapped should return wrapped insights', async () => {
      const response = await request(app)
        .get('/api/users/octocat/wrapped')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('year');
      expect(response.body.data).toHaveProperty('metrics');
      expect(response.body.data).toHaveProperty('archetype');
      expect(response.body.data.archetype).toHaveProperty('title');
      expect(response.body.data.archetype).toHaveProperty('badge');
    });

    test('GET /api/users/:username/badge.svg should return SVG badge', async () => {
      const response = await request(app)
        .get('/api/users/octocat/badge.svg')
        .expect(200);

      expect(response.headers['content-type']).toContain('image/svg+xml');
      const content = response.text || (response.body && response.body.toString()) || '';
      expect(content).toContain('<svg');
    });

    test('GET /api/users/:username/card.svg should return Proof-of-Work SVG card', async () => {
      const response = await request(app)
        .get('/api/users/octocat/card.svg?theme=light')
        .expect(200);

      expect(response.headers['content-type']).toContain('image/svg+xml');
      const content = response.text || (response.body && response.body.toString()) || '';
      expect(content).toContain('<svg');
      expect(content).toContain('@octocat');
      expect(content).toContain('365D CONTRIBUTIONS');
    });

    test('GET /api/users/:username/audit should return engineering signals and portfolio audit', async () => {
      const DeveloperInsightsService = require('../src/services/developerInsightsService');
      const spy = jest.spyOn(DeveloperInsightsService, 'getUserAudit').mockResolvedValueOnce({
        username: 'octocat',
        signals: { totalContributions: 1850, collaborationRatioPct: 5.2, activeDays365: 200, activeWeeks: 45, totalWeeks: 52, consistencyPct: 87 },
        calendar: [],
        portfolio: { totalRepos: 8, originalRepos: 8, forkedRepos: 0, archivedRepos: 0, missingDescriptionCount: 1, missingLicenseCount: 0, missingTopicsCount: 2, staleCount: 0, showcaseCandidates: [], recommendations: [] },
      });

      const response = await request(app)
        .get('/api/users/octocat/audit')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('signals');
      expect(response.body.data).toHaveProperty('portfolio');
      spy.mockRestore();
    });
  });

  describe('Leaderboard API', () => {
    test('GET /api/leaderboard should return leaderboard data', async () => {
      const response = await request(app)
        .get('/api/leaderboard')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('category');
      expect(response.body.data).toHaveProperty('period');
    });

    test('GET /api/leaderboard?category=public_contributions should accept public_contributions category', async () => {
      const response = await request(app)
        .get('/api/leaderboard?category=public_contributions')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('category', 'public_contributions');
    });

    test('GET /api/leaderboard/stats should return statistics', async () => {
      const response = await request(app)
        .get('/api/leaderboard/stats')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('totalUsers');
      expect(response.body.data).toHaveProperty('totalContributions');
    });

    test('GET /api/leaderboard/featured should return algorithmic featured developers', async () => {
      const response = await request(app)
        .get('/api/leaderboard/featured')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('worldwide');
      expect(response.body.data).toHaveProperty('pakistan');
      expect(response.body.data).toHaveProperty('languages');
    });

    test('GET /api/leaderboard/regions should return dynamic regions list', async () => {
      const response = await request(app)
        .get('/api/leaderboard/regions')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0]).toHaveProperty('name');
    });

    test('GET /api/leaderboard/snapshots should return regional snapshots', async () => {
      const response = await request(app)
        .get('/api/leaderboard/snapshots?region=pakistan')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
    });
  });

  describe('Platform Stats API', () => {
    test('GET /api/platform/stats should return live dynamic platform stats', async () => {
      const response = await request(app)
        .get('/api/platform/stats')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('indexedDevelopers');
      expect(response.body.data).toHaveProperty('totalContributions');
      expect(response.body.data).toHaveProperty('cadence', '7-Day Weekly Snapshots');
    });
  });

  describe('Analytics API', () => {
    test('GET /api/analytics should return analytics data', async () => {
      const response = await request(app)
        .get('/api/analytics')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('period');
    });

    test('GET /api/analytics/summary should return summary', async () => {
      const response = await request(app)
        .get('/api/analytics/summary')
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
    });

    test('POST /api/analytics/compare should return multi-user comparison', async () => {
      const response = await request(app)
        .post('/api/analytics/compare')
        .send({
          usernames: ['octocat', 'torvalds'],
          period: '30d'
        })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('users');
      expect(Array.isArray(response.body.data.users)).toBe(true);
    });
  });
});

describe('Error Handling', () => {
  test('GET /non-existent-route should return 404', async () => {
    const response = await request(app)
      .get('/non-existent-route')
      .expect(404);

    expect(response.body).toHaveProperty('error');
    expect(response.body.error).toHaveProperty('message');
  });

  test('Invalid GitHub username should return 400', async () => {
    const response = await request(app)
      .get('/api/users/invalid@username')
      .expect(400);

    expect(response.body).toHaveProperty('success', false);
    expect(response.body.error).toHaveProperty('type', 'ValidationError');
  });
});

describe('Anti-Spam Ranking, Concurrency & Developer Tools', () => {
  test('isSpamAnomaly should flag both public commit bots and private contribution anomalies', () => {
    const rankingService = require('../src/services/githubRankingService');
    expect(rankingService.isSpamAnomaly({ totalCommits: 108883, totalContributions: 108932, followers: 90 })).toBe(true);
    expect(rankingService.isSpamAnomaly({ totalCommits: 267, totalContributions: 88308, followers: 140 })).toBe(true);
    expect(rankingService.isSpamAnomaly({ totalCommits: 10, totalContributions: 250000, followers: 500 })).toBe(true);
    expect(rankingService.isSpamAnomaly({ totalCommits: 1555, totalContributions: 9544, followers: 430 })).toBe(false);
    expect(rankingService.isSpamAnomaly({ totalCommits: 10254, totalContributions: 36778, followers: 266 })).toBe(false);
  });

  test('getNonSpamMongoFilter should enforce active individual non-anomalous constraints', () => {
    const rankingService = require('../src/services/githubRankingService');
    const filter = rankingService.getNonSpamMongoFilter();
    expect(filter).toHaveProperty('isActive', true);
    expect(filter).toHaveProperty('accountType');
    expect(Array.isArray(filter.$nor)).toBe(true);
    expect(filter.$nor.length).toBeGreaterThanOrEqual(2);
  });

  test('CacheManager.getOrSet should coalesce concurrent misses into one loader execution', async () => {
    const CacheManager = require('../src/utils/cache');
    let invocations = 0;
    const key = `jest_singleflight_${Date.now()}`;
    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        CacheManager.getOrSet('user_profile', key, async () => {
          invocations += 1;
          await new Promise((r) => setTimeout(r, 20));
          return { ok: true };
        }, 30)
      )
    );
    expect(invocations).toBe(1);
    expect(results).toHaveLength(25);
  });

  test('GET /api/analytics/repo should validate required repo query param', async () => {
    const response = await request(app)
      .get('/api/analytics/repo')
      .expect(400);

    expect(response.body).toHaveProperty('success', false);
  });

  test('GET /api/analytics/repo should return PR diagnostics and hygiene checklist', async () => {
    const GitHubService = require('../src/services/githubService');
    const spy = jest.spyOn(GitHubService.prototype, 'getRepoHealthAndPRMetrics').mockResolvedValueOnce({
      repo: { fullName: 'octocat/hello-world', stars: 100, forks: 20, openPRsCount: 2, workflowCount: 1 },
      prDiagnostics: { sampleSize: 10, medianMergeHours: 4.5, p90MergeHours: 24.0, avgPrLinesChanged: 120, unreviewedMergePct: 10, staleOpenPrCount: 0, staleOpenPRs: [], topReviewers: [] },
      hygiene: { hasReadme: true, hasLicense: true, hasContributing: true, hasCI: true, hasDependabot: false, hasRelease: true },
    });

    const response = await request(app)
      .get('/api/analytics/repo?repo=octocat/hello-world')
      .expect(200);

    expect(response.body).toHaveProperty('success', true);
    expect(response.body.data.prDiagnostics).toHaveProperty('medianMergeHours', 4.5);
    expect(response.body.data.hygiene).toHaveProperty('hasCI', true);
    spy.mockRestore();
  });

  test('GET /api/explore/issues should return unclaimed good-first-issues list', async () => {
    const GitHubService = require('../src/services/githubService');
    const spy = jest.spyOn(GitHubService.prototype, 'searchGoodFirstIssues').mockResolvedValueOnce({
      totalCount: 1,
      language: 'TypeScript',
      issues: [{ id: 1, number: 42, title: 'Improve docs', repoFullName: 'octocat/hello-world', comments: 0 }],
    });

    const response = await request(app)
      .get('/api/explore/issues?language=TypeScript')
      .expect(200);

    expect(response.body).toHaveProperty('success', true);
    expect(Array.isArray(response.body.data.issues)).toBe(true);
    expect(response.body.data.issues[0]).toHaveProperty('comments', 0);
    spy.mockRestore();
  });
});
