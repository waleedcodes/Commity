// [Commity Phase 2: Implement] githubService.js
const { createGitHubClient, createGraphQLClient, withGitHubSlot, GITHUB_CONFIG } = require('../config/github');
const logger = require('../utils/logger');
const CacheManager = require('../utils/cache');
const Helpers = require('../utils/helpers');
const { CACHE_KEYS, TIME } = require('../config/constants');
const { ErrorFactory } = require('../middleware/errorHandler');

class GitHubService {
  constructor() {
    this.octokit = createGitHubClient();
    this.graphql = createGraphQLClient();
  }

  /**
   * Get user profile information from GitHub
   * @param {string} username - GitHub username
   * @returns {Promise<object>} User profile data
   */
  async getUserProfile(username) {
    const cacheKey = CacheManager.generateKey('user_profile', username);
    
    return await CacheManager.getOrSet(
      CACHE_KEYS.USER_PROFILE,
      cacheKey,
      async () => {
        try {
          logger.info(`Fetching GitHub profile for: ${username}`);
          const { data } = await withGitHubSlot(() =>
            this.octokit.rest.users.getByUsername({
              username,
            })
          );

          const profile = {
            githubId: data.id,
            username: data.login,
            type: data.type || 'User',
            accountType: data.type || 'User',
            name: data.name,
            email: data.email,
            bio: data.bio,
            avatarUrl: data.avatar_url,
            htmlUrl: data.html_url,
            company: data.company,
            location: data.location,
            blog: data.blog,
            twitterUsername: data.twitter_username,
            publicRepos: data.public_repos,
            publicGists: data.public_gists,
            followers: data.followers,
            following: data.following,
            githubCreatedAt: new Date(data.created_at),
            githubUpdatedAt: new Date(data.updated_at),
          };

          logger.info(`Successfully fetched profile for: ${username}`);
          return profile;
        } catch (error) {
          if (error.status === 404) {
            throw ErrorFactory.notFound(`GitHub user '${username}' not found`);
          }
          throw ErrorFactory.githubAPI(`Failed to fetch user profile: ${error.message}`, error.status);
        }
      },
      5 * 60 // 5 minutes cache
    );
  }

  /**
   * Get user's repositories
   * @param {string} username - GitHub username
   * @param {object} options - Query options
   * @returns {Promise<Array>} Array of repositories
   */
  async getUserRepositories(username, options = {}) {
    const cacheKey = CacheManager.generateKey('user_repos', username, JSON.stringify(options));
    
    return await CacheManager.getOrSet(
      CACHE_KEYS.USER_REPOS,
      cacheKey,
      async () => {
        try {
          logger.info(`Fetching repositories for: ${username}`);
          
          const params = {
            username,
            type: options.type || 'owner', // owner, all, member
            sort: options.sort || 'updated',
            direction: options.direction || 'desc',
            per_page: options.per_page || 100,
            page: options.page || 1,
          };

          const { data } = await withGitHubSlot(() => this.octokit.rest.repos.listForUser(params));

          const repositories = data.map(repo => ({
            name: repo.name,
            fullName: repo.full_name,
            description: repo.description,
            private: repo.private,
            fork: repo.fork,
            homepage: repo.homepage,
            language: repo.language,
            stargazersCount: repo.stargazers_count,
            forksCount: repo.forks_count,
            watchersCount: repo.watchers_count,
            size: repo.size,
            license:
              repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION'
                ? repo.license.spdx_id
                : repo.license?.name || null,
            defaultBranch: repo.default_branch,
            openIssuesCount: repo.open_issues_count,
            topics: repo.topics || [],
            hasIssues: repo.has_issues,
            hasProjects: repo.has_projects,
            hasWiki: repo.has_wiki,
            hasPages: repo.has_pages,
            hasDownloads: repo.has_downloads,
            archived: repo.archived,
            disabled: repo.disabled,
            pushedAt: repo.pushed_at ? new Date(repo.pushed_at) : null,
            createdAt: new Date(repo.created_at),
            updatedAt: new Date(repo.updated_at),
            htmlUrl: repo.html_url,
          }));

          logger.info(`Successfully fetched ${repositories.length} repositories for: ${username}`);
          return repositories;
        } catch (error) {
          if (error.status === 404) {
            throw ErrorFactory.notFound(`GitHub user '${username}' not found`);
          }
          throw ErrorFactory.githubAPI(`Failed to fetch repositories: ${error.message}`, error.status);
        }
      },
      10 * 60 // 10 minutes cache
    );
  }

  /**
   * Get user's public events (activity)
   * @param {string} username - GitHub username
   * @param {object} options - Query options
   * @returns {Promise<Array>} Array of events
   */
  async getUserEvents(username, options = {}) {
    const cacheKey = CacheManager.generateKey('user_events', username, JSON.stringify(options));
    
    return await CacheManager.getOrSet(
      CACHE_KEYS.USER_EVENTS,
      cacheKey,
      async () => {
        try {
          logger.info(`Fetching events for: ${username}`);
          
          const params = {
            username,
            per_page: options.per_page || 100,
            page: options.page || 1,
          };

          const { data } = await this.octokit.rest.activity.listPublicEventsForUser(params);

          const events = data.map(event => ({
            id: event.id,
            type: event.type,
            actor: {
              id: event.actor.id,
              login: event.actor.login,
              avatarUrl: event.actor.avatar_url,
            },
            repo: {
              id: event.repo.id,
              name: event.repo.name,
              url: event.repo.url,
            },
            payload: this._processEventPayload(event.type, event.payload),
            public: event.public,
            createdAt: new Date(event.created_at),
          }));

          logger.info(`Successfully fetched ${events.length} events for: ${username}`);
          return events;
        } catch (error) {
          if (error.status === 404) {
            throw ErrorFactory.notFound(`GitHub user '${username}' not found`);
          }
          throw ErrorFactory.githubAPI(`Failed to fetch events: ${error.message}`, error.status);
        }
      },
      2 * 60 // 2 minutes cache (events are more dynamic)
    );
  }

  /**
   * Get user's contribution activity using GraphQL
   * @param {string} username - GitHub username
   * @returns {Promise<object>} Contribution data
   */
  async getUserContributions(username, forceRefresh = false) {
    const cacheKey = CacheManager.generateKey('user_contributions', username);
    if (forceRefresh) {
      CacheManager.del(CACHE_KEYS.USER_PROFILE, cacheKey);
    }
    
    return await CacheManager.getOrSet(
      CACHE_KEYS.USER_PROFILE,
      cacheKey,
      async () => {
        try {
          logger.info(`Fetching contributions for: ${username}`);
          
          const query = `
            query userContributionCalendar($username: String!) {
              user(login: $username) {
                contributionsCollection {
                  restrictedContributionsCount
                  contributionCalendar {
                    totalContributions
                    weeks {
                      contributionDays {
                        contributionCount
                        date
                        contributionLevel
                      }
                    }
                  }
                  totalCommitContributions
                  totalIssueContributions
                  totalPullRequestContributions
                  totalPullRequestReviewContributions
                  totalRepositoryContributions
                }
                repositories(first: 100, orderBy: {field: STARGAZERS, direction: DESC}) {
                  nodes {
                    name
                    stargazerCount
                    primaryLanguage {
                      name
                      color
                    }
                  }
                }
              }
            }
          `;

          const { user } = await withGitHubSlot(() => this.graphql(query, { username }));

          if (!user) {
            throw ErrorFactory.notFound(`GitHub user '${username}' not found`);
          }

          const totalCalendar = user.contributionsCollection.contributionCalendar?.totalContributions || 0;
          const privateContribs = user.contributionsCollection.restrictedContributionsCount || 0;
          const publicContribs = Math.max(0, totalCalendar - privateContribs);
          const totalContributions = totalCalendar;

            const calendarDays = user.contributionsCollection.contributionCalendar.weeks
              .flatMap(week => week.contributionDays)
              .map(day => ({
                date: new Date(day.date),
                contributionCount: day.contributionCount,
                contributionLevel: day.contributionLevel,
              }));

            // Calculate exact longest and current streaks from verified calendar
            let longestStreak = 0;
            let running = 0;
            for (let i = 0; i < calendarDays.length; i++) {
              if (calendarDays[i].contributionCount > 0) {
                running++;
                if (running > longestStreak) longestStreak = running;
              } else {
                running = 0;
              }
            }

            let currentStreak = 0;
            const lastIdx = calendarDays.length - 1;
            if (lastIdx >= 0) {
              let startIdx = lastIdx;
              if (calendarDays[lastIdx].contributionCount === 0 && lastIdx > 0 && calendarDays[lastIdx - 1].contributionCount > 0) {
                startIdx = lastIdx - 1;
              }
              for (let i = startIdx; i >= 0; i--) {
                if (calendarDays[i].contributionCount > 0) {
                  currentStreak++;
                } else {
                  break;
                }
              }
            }

            const contributionsData = {
              totalContributions,
              publicContributions: publicContribs,
              privateContributions: privateContribs,
              totalCommits: user.contributionsCollection.totalCommitContributions || 0,
              totalIssues: user.contributionsCollection.totalIssueContributions || 0,
              totalPullRequests: user.contributionsCollection.totalPullRequestContributions || 0,
              totalReviews: user.contributionsCollection.totalPullRequestReviewContributions || 0,
              totalRepositories: user.contributionsCollection.totalRepositoryContributions || 0,
              contributionStreak: currentStreak,
              longestStreak: longestStreak,
              contributionCalendar: calendarDays,
              topRepositories: user.repositories.nodes.map(repo => ({
                name: repo.name,
                stars: repo.stargazerCount,
                language: repo.primaryLanguage?.name || null,
                languageColor: repo.primaryLanguage?.color || null,
              })),
            };

          logger.info(`Successfully fetched contributions for: ${username}`);
          return contributionsData;
        } catch (error) {
          if (error.message && error.message.includes('Could not resolve to a User')) {
            logger.info(`GitHub login '${username}' is not a User account (likely an Organization). Returning zeroed contribution metrics.`);
            return {
              totalContributions: 0,
              publicContributions: 0,
              privateContributions: 0,
              totalCommits: 0,
              totalIssues: 0,
              totalPullRequests: 0,
              totalReviews: 0,
              totalRepositories: 0,
              contributionStreak: 0,
              longestStreak: 0,
              contributionCalendar: [],
              topRepositories: [],
            };
          }
          logger.warn(`GraphQL contributions fetch failed for ${username}, falling back to defaults: ${error.message}`);
          return {
            totalContributions: 0,
            publicContributions: 0,
            privateContributions: 0,
            totalCommits: 0,
            totalIssues: 0,
            totalPullRequests: 0,
            totalReviews: 0,
            totalRepositories: 0,
            contributionStreak: 0,
            longestStreak: 0,
            contributionCalendar: [],
            topRepositories: [],
          };
        }
      },
      10 * 60 // 10 minutes cache
    );
  }

  /**
   * Get user's language statistics
   * @param {string} username - GitHub username
   * @returns {Promise<Array>} Language statistics
   */
  async getUserLanguages(username) {
    const cacheKey = CacheManager.generateKey('user_languages', username);
    
    return await CacheManager.getOrSet(
      CACHE_KEYS.USER_PROFILE,
      cacheKey,
      async () => {
        try {
          logger.info(`Fetching language statistics for: ${username}`);
          
          const repositories = await this.getUserRepositories(username, { type: 'owner' });
          const languageStats = {};
          let totalBytes = 0;

          // Compute language share directly from repository metadata (0 extra REST calls vs 12/user)
          // Prefer non-fork repositories so forked code doesn't skew the developer's primary stack.
          const ownRepos = (repositories || []).filter((r) => !r.fork && r.language);
          const sourceRepos = ownRepos.length > 0 ? ownRepos : (repositories || []).filter((r) => r.language);

          for (const repo of sourceRepos) {
            const weight = Math.max(1, (repo.size || 1) * 1024);
            languageStats[repo.language] = (languageStats[repo.language] || 0) + weight;
            totalBytes += weight;
          }

          // Convert to percentage-based statistics
          const languageArray = Object.entries(languageStats)
            .map(([name, bytes]) => ({
              name,
              bytes,
              percentage: Helpers.calculatePercentage(bytes, totalBytes),
              color: this._getLanguageColor(name),
            }))
            .sort((a, b) => b.bytes - a.bytes);

          logger.info(`Successfully calculated language statistics for: ${username} (from ${sourceRepos.length} repos, 0 extra calls)`);
          return languageArray;
        } catch (error) {
          throw ErrorFactory.githubAPI(`Failed to fetch language statistics: ${error.message}`);
        }
      },
      60 * 60 // 1 hour cache
    );
  }

  /**
   * Search users on GitHub
   * @param {string} query - Search query
   * @param {object} options - Search options
   * @returns {Promise<object>} Search results
   */
  async searchUsers(query, options = {}) {
    try {
      // Ensure search query specifically targets individual developers (type:user)
      let finalQuery = query || '';
      if (!finalQuery.includes('type:')) {
        finalQuery = `${finalQuery} type:user`.trim();
      }

      logger.info(`Searching GitHub users: ${finalQuery}`);
      
      const params = {
        q: finalQuery,
        sort: options.sort || 'followers',
        order: options.order || 'desc',
        per_page: options.per_page || 30,
        page: options.page || 1,
      };

      const { data } = await this.octokit.rest.search.users(params);

      // Filter out any organization accounts just in case
      const individualUsers = (data.items || []).filter(user => user.type !== 'Organization');

      const results = {
        totalCount: data.total_count,
        incompleteResults: data.incomplete_results,
        users: individualUsers.map(user => ({
          githubId: user.id,
          username: user.login,
          avatarUrl: user.avatar_url,
          htmlUrl: user.html_url,
          type: user.type,
          score: user.score,
        })),
      };

      logger.info(`Found ${results.users.length} individual users (out of ${results.totalCount}) for query: ${finalQuery}`);
      return results;
    } catch (error) {
      throw ErrorFactory.githubAPI(`Search failed: ${error.message}`, error.status);
    }
  }

  /**
   * Search open, unclaimed "good first issue" opportunities on active non-archived GitHub repos.
   * Uses `comments:<3` so contributors see genuinely open tasks rather than crowded threads.
   */
  async searchGoodFirstIssues({ language = '', query = '', perPage = 24, page = 1 } = {}) {
    const safeLang = String(language || '').replace(/[^a-zA-Z0-9+#-]/g, '').trim();
    const safeQuery = String(query || '').trim().slice(0, 80);
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safePerPage = Math.min(40, Math.max(1, parseInt(perPage, 10) || 24));
    const cacheKey = CacheManager.generateKey('good_first_issues', `${safeLang}_${safeQuery}_${safePage}_${safePerPage}`);

    return CacheManager.getOrSet(
      CACHE_KEYS.ANALYTICS,
      cacheKey,
      async () => {
        const parts = [
          'is:issue',
          'is:open',
          'label:"good first issue"',
          'archived:false',
          'comments:<3',
        ];
        if (safeLang && safeLang.toLowerCase() !== 'all') {
          parts.push(`language:"${safeLang}"`);
        }
        if (safeQuery) {
          parts.push(safeQuery);
        }

        const { data } = await withGitHubSlot(() =>
          this.octokit.rest.search.issuesAndPullRequests({
            q: parts.join(' '),
            sort: 'updated',
            order: 'desc',
            per_page: safePerPage,
            page: safePage,
          })
        );

        const issues = (data.items || []).map((item) => {
          const repoFullName = item.repository_url
            ? item.repository_url.replace('https://api.github.com/repos/', '')
            : '';
          return {
            id: item.id,
            number: item.number,
            title: item.title,
            htmlUrl: item.html_url,
            repoFullName,
            contributeUrl: repoFullName ? `https://github.com/${repoFullName}/contribute` : item.html_url,
            comments: item.comments || 0,
            labels: (item.labels || []).map((l) => l.name).slice(0, 4),
            author: item.user?.login || null,
            createdAt: item.created_at,
            updatedAt: item.updated_at,
          };
        });

        return {
          totalCount: Math.min(data.total_count || issues.length, 1000),
          language: safeLang || 'all',
          issues,
        };
      },
      15 * 60
    );
  }

  /**
   * Inspect repository health & PR workflow bottlenecks in a single GraphQL query.
   */
  async getRepoHealthAndPRMetrics(owner, name) {
    const cleanOwner = String(owner || '').replace(/[^a-zA-Z0-9-]/g, '').trim();
    const cleanName = String(name || '').replace(/[^a-zA-Z0-9._-]/g, '').trim();
    if (!cleanOwner || !cleanName) {
      throw ErrorFactory.badRequest('Valid owner and repository name are required');
    }

    const cacheKey = CacheManager.generateKey('repo_health', `${cleanOwner}/${cleanName}`.toLowerCase());

    return CacheManager.getOrSet(
      CACHE_KEYS.ANALYTICS,
      cacheKey,
      async () => {
        const query = `
          query($owner: String!, $name: String!) {
            repository(owner: $owner, name: $name) {
              nameWithOwner
              description
              url
              homepageUrl
              stargazerCount
              forkCount
              isArchived
              isFork
              pushedAt
              updatedAt
              primaryLanguage { name }
              licenseInfo { spdxId name }
              defaultBranchRef { name }
              repositoryTopics(first: 8) {
                nodes { topic { name } }
              }
              openIssues: issues(states: OPEN) { totalCount }
              openPRsCount: pullRequests(states: OPEN) { totalCount }
              rootTree: object(expression: "HEAD:") {
                ... on Tree {
                  entries { name }
                }
              }
              dependabot: object(expression: "HEAD:.github/dependabot.yml") {
                oid
              }
              latestRelease {
                tagName
                publishedAt
              }
              workflows: object(expression: "HEAD:.github/workflows") {
                ... on Tree {
                  entries { name }
                }
              }
              mergedPRs: pullRequests(states: MERGED, first: 30, orderBy: { field: UPDATED_AT, direction: DESC }) {
                nodes {
                  number
                  title
                  url
                  createdAt
                  mergedAt
                  additions
                  deletions
                  changedFiles
                  author { login }
                  reviews(first: 10) {
                    nodes {
                      author { login }
                      state
                    }
                  }
                }
              }
              recentOpenPRs: pullRequests(states: OPEN, first: 25, orderBy: { field: UPDATED_AT, direction: DESC }) {
                nodes {
                  number
                  title
                  url
                  createdAt
                  updatedAt
                  isDraft
                  author { login }
                }
              }
            }
          }
        `;

        let res;
        try {
          res = await withGitHubSlot(() => this.graphql(query, { owner: cleanOwner, name: cleanName }));
        } catch (err) {
          if (err?.message?.includes('Could not resolve to a Repository')) {
            throw ErrorFactory.notFound(`Repository '${cleanOwner}/${cleanName}' not found`);
          }
          throw ErrorFactory.githubAPI(`Failed to inspect repository: ${err.message}`);
        }

        const repo = res?.repository;
        if (!repo) {
          throw ErrorFactory.notFound(`Repository '${cleanOwner}/${cleanName}' not found`);
        }

        const mergedNodes = repo.mergedPRs?.nodes || [];
        const mergeDurationsHours = [];
        const prSizes = [];
        let unreviewedMerges = 0;
        const reviewerCounts = new Map();

        for (const pr of mergedNodes) {
          if (pr.createdAt && pr.mergedAt) {
            const hrs = Math.max(0, (new Date(pr.mergedAt).getTime() - new Date(pr.createdAt).getTime()) / (1000 * 60 * 60));
            mergeDurationsHours.push(hrs);
          }
          prSizes.push((pr.additions || 0) + (pr.deletions || 0));

          const prAuthor = pr.author?.login?.toLowerCase() || '';
          const humanReviews = (pr.reviews?.nodes || []).filter(
            (rv) => rv.author?.login && rv.author.login.toLowerCase() !== prAuthor
          );
          if (humanReviews.length === 0) {
            unreviewedMerges += 1;
          }
          const seenReviewersOnPr = new Set();
          for (const rv of humanReviews) {
            const login = rv.author.login;
            if (!seenReviewersOnPr.has(login)) {
              seenReviewersOnPr.add(login);
              reviewerCounts.set(login, (reviewerCounts.get(login) || 0) + 1);
            }
          }
        }

        mergeDurationsHours.sort((a, b) => a - b);
        const percentile = (sorted, p) => {
          if (sorted.length === 0) return null;
          const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
          return Number(sorted[idx].toFixed(1));
        };

        const avgPrSize =
          prSizes.length > 0
            ? Math.round(prSizes.reduce((s, v) => s + v, 0) / prSizes.length)
            : null;

        const now = Date.now();
        const staleOpenPRs = (repo.recentOpenPRs?.nodes || [])
          .filter((pr) => now - new Date(pr.updatedAt).getTime() > 14 * 24 * 60 * 60 * 1000)
          .map((pr) => ({
            number: pr.number,
            title: pr.title,
            url: pr.url,
            author: pr.author?.login || 'ghost',
            daysIdle: Math.round((now - new Date(pr.updatedAt).getTime()) / (24 * 60 * 60 * 1000)),
          }));

        const topReviewers = Array.from(reviewerCounts.entries())
          .map(([login, count]) => ({ login, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);

        const workflows = (repo.workflows?.entries || []).map((e) => e.name);
        const rootNames = (repo.rootTree?.entries || []).map((e) => String(e.name || '').toLowerCase());
        const hygiene = {
          hasReadme: rootNames.some((n) => n.startsWith('readme')),
          hasLicense: Boolean(repo.licenseInfo?.spdxId) || rootNames.some((n) => n.startsWith('license')),
          hasContributing: rootNames.some((n) => n.startsWith('contributing')),
          hasCI: workflows.length > 0,
          hasDependabot: Boolean(repo.dependabot?.oid),
          hasRelease: Boolean(repo.latestRelease?.tagName),
          latestRelease: repo.latestRelease || null,
        };

        return {
          repo: {
            fullName: repo.nameWithOwner,
            description: repo.description || null,
            url: repo.url,
            homepageUrl: repo.homepageUrl || null,
            stars: repo.stargazerCount || 0,
            forks: repo.forkCount || 0,
            isArchived: Boolean(repo.isArchived),
            isFork: Boolean(repo.isFork),
            pushedAt: repo.pushedAt,
            primaryLanguage: repo.primaryLanguage?.name || null,
            license:
              repo.licenseInfo?.spdxId && repo.licenseInfo.spdxId !== 'NOASSERTION'
                ? repo.licenseInfo.spdxId
                : repo.licenseInfo?.name || null,
            defaultBranch: repo.defaultBranchRef?.name || 'main',
            topics: (repo.repositoryTopics?.nodes || []).map((t) => t.topic?.name).filter(Boolean),
            openIssuesCount: repo.openIssues?.totalCount || 0,
            openPRsCount: repo.openPRsCount?.totalCount || 0,
            workflowCount: workflows.length,
            workflows: workflows.slice(0, 10),
          },
          prDiagnostics: {
            sampleSize: mergedNodes.length,
            medianMergeHours: percentile(mergeDurationsHours, 50),
            p90MergeHours: percentile(mergeDurationsHours, 90),
            avgPrLinesChanged: avgPrSize,
            unreviewedMergePct:
              mergedNodes.length > 0
                ? Math.round((unreviewedMerges / mergedNodes.length) * 100)
                : null,
            staleOpenPrCount: staleOpenPRs.length,
            staleOpenPRs: staleOpenPRs.slice(0, 8),
            topReviewers,
          },
          hygiene,
        };
      },
      15 * 60
    );
  }

  /**
   * Get GitHub rate limit status
   * @returns {Promise<object>} Rate limit information
   */
  async getRateLimit() {
    const cacheKey = 'github_rate_limit';
    
    return await CacheManager.getOrSet(
      CACHE_KEYS.RATE_LIMIT,
      cacheKey,
      async () => {
        try {
          const { data } = await this.octokit.rest.rateLimit.get();
          return data.rate;
        } catch (error) {
          throw ErrorFactory.githubAPI(`Failed to get rate limit: ${error.message}`);
        }
      },
      60 // 1 minute cache
    );
  }

  /**
   * Process event payload based on event type
   * @private
   */
  _processEventPayload(eventType, payload) {
    switch (eventType) {
      case 'PushEvent':
        return {
          ref: payload.ref,
          size: payload.size,
          commits: payload.commits?.length || 0,
        };
      case 'PullRequestEvent':
        return {
          action: payload.action,
          number: payload.number,
          title: payload.pull_request?.title,
        };
      case 'IssuesEvent':
        return {
          action: payload.action,
          number: payload.issue?.number,
          title: payload.issue?.title,
        };
      case 'CreateEvent':
        return {
          refType: payload.ref_type,
          ref: payload.ref,
        };
      case 'ForkEvent':
        return {
          forkee: payload.forkee?.full_name,
        };
      default:
        return payload;
    }
  }

  /**
   * Get language color (simplified mapping)
   * @private
   */
  _getLanguageColor(language) {
    const colors = {
      JavaScript: '#f1e05a',
      TypeScript: '#2b7489',
      Python: '#3572A5',
      Java: '#b07219',
      'C++': '#f34b7d',
      C: '#555555',
      'C#': '#239120',
      PHP: '#4F5D95',
      Ruby: '#701516',
      Go: '#00ADD8',
      Rust: '#dea584',
      Swift: '#ffac45',
      Kotlin: '#F18E33',
      Scala: '#c22d40',
      R: '#198CE7',
      MATLAB: '#e16737',
      Shell: '#89e051',
      HTML: '#e34c26',
      CSS: '#1572B6',
      Vue: '#2c3e50',
      React: '#61dafb',
    };
    
    return colors[language] || Helpers.generateColorFromString(language);
  }
}

module.exports = GitHubService;
