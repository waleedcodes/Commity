<!-- [Commity Phase 2: Implement] README.md -->
# Commity

**GitHub developer intelligence, anti-spam regional rankings, portfolio audits, and open-source opportunity discovery — powered directly by GitHub GraphQL & REST.**

[![CI](https://github.com/waleedcodes/Commity/actions/workflows/ci.yml/badge.svg)](https://github.com/waleedcodes/Commity/actions/workflows/ci.yml)
[![Weekly Snapshot Sync](https://github.com/waleedcodes/Commity/actions/workflows/weekly-sync.yml/badge.svg)](https://github.com/waleedcodes/Commity/actions/workflows/weekly-sync.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

Commity replaces stale third-party leaderboard mirrors with an autonomous ranking and engineering-signal platform built on Next.js 15 (App Router + Turbopack), Express, and MongoDB Atlas.

---

## Core Capabilities

### 1. Authentic Anti-Spam Regional Leaderboards (`/leaderboard`)
- **Direct GitHub GraphQL Ingestion**: Captures genuine 365-day `contributionCalendar` totals, splitting **Public** vs **Private (`restrictedContributionsCount`)** contributions without double-counting.
- **3-Category Standings**: Tracks `All` (`countryRankAll`), `Public` (`countryRankPublic`), and `Commits` (`countryRankCommits`) across Top 256 regional cohorts.
- **Strict Qualification & Anomaly Filtering**:
  - Requires at least **70 followers** for national Top 256 qualification.
  - Disqualifies automated commit-loop bots (`totalCommits > 30,000 && followers < 200`, `totalContributions > 50,000 && followers < 200`, or `totalContributions > 200,000`).
  - Unqualified or outside-Top-256 profiles display cleanly as **`Unranked`** — never synthetic local DB counts.

### 2. Engineering Signals & Portfolio Audit (`/profile/[username]`)
- **52-Week Contribution Heatmap**: Interactive calendar grid showing active days `/ 365`, active weeks `/ 53`, weekday/weekend split, and peak day.
- **Collaboration Signals**: Surfaces `(PRs + Code Reviews) / Total Contributions` alongside repository portfolio checks.
- **Portfolio Cleanup Checklist**: Flags active original repos missing descriptions, open-source licenses, topic tags, or untouched for >1 year, and ranks the top 3 **Showcase Candidates**.
- **Proof-of-Work Markdown Export**: One-click summary export for portfolios and resumes.

### 3. Open Source Finder & Repo Health Inspector (`/explore`)
- **Unclaimed Good First Issues**: Searches open `good first issue` tasks on active, non-archived repositories with `< 3` comments so contributors skip crowded threads.
- **PR Bottleneck & Hygiene Diagnostics** (`/explore?tab=repo`): Queries any `owner/repo` in one GraphQL call for **median time-to-merge**, **P90 merge tail**, **avg PR lines changed**, **unreviewed merge %**, **stale open PRs (>14d)**, **top reviewers**, and a **Maintainer Hygiene Checklist** (`README`, `License`, `CONTRIBUTING.md`, CI workflows, Dependabot, latest release).

### 4. Developer API, Stack Discovery & Embeddable SVG Cards (`/developers`, `/profile`, `/analytics`, `/wrapped`)
- **Public JSON API Playground** (`/developers`): Live endpoint tester with `curl` and `fetch()` snippets.
- **Embeddable SVG Cards**:
  - Proof-of-Work Card (`dark`/`light`): `GET /api/users/:username/card.svg?theme=dark`
  - Rank Pill Badge: `GET /api/users/:username/badge.svg`
  - Streak Card: `GET /api/users/:username/streak.svg`
- **Stack & Country Talent Directory** (`/profile`): Filter verified developers by country and primary language.
- **Head-to-Head Comparison** (`/analytics`): Compare 365-day output, code reviews, and shared vs unique languages.

---

## High-Concurrency Architecture

Built for public open-source traffic without exhausting GitHub API limits:
- **Single-Flight Cache Deduplication** (`CacheManager.getOrSet`): Concurrent cache misses share a single upstream request (100 simultaneous requests = 1 GitHub call).
- **Concurrency Semaphore** (`withGitHubSlot`): Queues burst traffic (`GITHUB_MAX_CONCURRENCY`, default `8`) smoothly instead of triggering GitHub secondary rate limits.
- **Multi-Token Round-Robin Pool**: Supports comma-separated `GITHUB_TOKENS=tok1,tok2,...` (multiplying `5,000 req/hr` per token).
- **0-Extra-Call Language Analysis**: Derives language breakdown from repository metadata rather than per-repo REST fan-out calls.
- **60-Second Sync Cooldown & `E11000` Race Protection**: Prevents duplicate concurrent inserts and rapid sync hammering.
- **Optional Redis Backing**: Supports shared cache across serverless instances via `REDIS_URL`.

---

## Project Structure

```text
Commity/
├── .github/workflows/
│   ├── ci.yml                              # Jest suite, server parity check, ESLint & Next build
│   └── weekly-sync.yml                     # Automated Monday 02:00 UTC multi-region sync
├── backend/
│   ├── scripts/
│   │   ├── populateTopDevelopers.js
│   │   ├── seed.js
│   │   └── syncAuthenticLeaderboard.js     # CLI regional RankingSnapshot generator
│   ├── src/
│   │   ├── config/                         # DB, constants, GitHub token pool + semaphore
│   │   ├── controllers/                    # Analytics, Leaderboard, User, Wrapped controllers
│   │   ├── middleware/                     # Validation, auth, rate limit, error handling
│   │   ├── models/                         # Mongoose schemas (User, Analytics, RankingSnapshot)
│   │   ├── routes/                         # Express routes
│   │   ├── services/                       # RankingEngine, DeveloperInsights, GitHubService, SyncWorker
│   │   └── utils/                          # Single-flight CacheManager, helpers, Winston logger
│   └── tests/api.test.js                   # Jest + Supertest API & unit test suite
├── frontend/
│   ├── app/
│   │   ├── analytics/                      # Developer comparison & tech stack overlap
│   │   ├── api/                            # Next.js App Router serverless API routes
│   │   ├── components/                     # Navigation, Footer, CommandPalette, Heatmap, home/, ui/DataPrimitives
│   │   ├── dashboard/                      # Platform overview & public events
│   │   ├── developers/                     # Public API playground & SVG card generator
│   │   ├── explore/                        # Unclaimed issues & repo PR bottleneck inspector
│   │   ├── leaderboard/                    # Filterable regional & global leaderboard + CSV export
│   │   ├── profile/                        # Stack directory & deep profile + Portfolio Audit
│   │   └── wrapped/                        # Annual developer summary
│   ├── scripts/sync-weekly.js              # Weekly snapshot + stale profile runner
│   └── server/                             # Synced serverless mirror of backend/src + adapter
├── scripts/sync-server.sh                  # Single-source sync: backend/src -> frontend/server
├── CONTRIBUTING.md
├── README.md
└── SETUP.md
```

---

## Quick Start

See [SETUP.md](SETUP.md) for full environment setup and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution rules.

```bash
# 1. Configure env files
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local

# 2. Install & run Next.js (frontend + serverless /api routes)
cd frontend
npm install
npm run dev

# 3. Generate a verified regional snapshot (optional)
cd ../backend
npm install
node scripts/syncAuthenticLeaderboard.js "Pakistan" 5
```

### Verification Commands

```bash
# Backend unit & API test suite
cd backend && npm test

# Sync backend/src -> frontend/server and verify zero drift
./scripts/sync-server.sh && git diff --exit-code frontend/server

# Frontend lint & production build
cd frontend && npm run lint && npm run build
```

---

## License

MIT — see [LICENSE](LICENSE). Maintained by [@waleedcodes](https://github.com/waleedcodes).
