# Contributing to Commity

Thanks for contributing to Commity. This guide covers the project structure, local setup, ranking rules, and the workflow for keeping shared server code in sync.

## Repository Layout

```text
Commity/
├── .github/workflows/weekly-sync.yml   # Automated Monday 02:00 UTC snapshot sync
├── backend/                            # Express API, shared source, Jest tests, CLI sync scripts
├── frontend/                           # Next.js App Router UI + serverless /api handlers
│   └── server/                         # Synced mirror of backend/src (plus adapter, DB pool, logger)
└── scripts/sync-server.sh              # Single-source sync: backend/src -> frontend/server
```

## Local Setup

1. Copy env templates:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env.local`
2. Fill in `MONGODB_URI` (append `/commity` before `?` so data doesn't land in `test`) and `GITHUB_TOKEN` (or `GITHUB_TOKENS` for rotation).
3. Install & run the unified Next.js app:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. (Optional) Generate a regional ranking snapshot:
   ```bash
   cd backend
   node scripts/syncAuthenticLeaderboard.js "Pakistan" 5
   ```

## Keeping Backend & Serverless Logic in Sync

Always edit domain logic (models, services, controllers, middleware, `config/constants.js`, `config/github.js`, `utils/cache.js`, `utils/helpers.js`) inside **`backend/src/`**, then run:

```bash
./scripts/sync-server.sh
```

Never edit mirrored files directly under `frontend/server/` (except `adapter.js`, `config/database.js`, and `utils/logger.js`, which are serverless-specific).

## Ranking & Anti-Spam Rules

- Minimum **70 followers** required for national Top 256 qualification.
- Disqualified anomalies (`isSpamAnomaly` in `backend/src/services/githubRankingService.js`):
  - `totalCommits > 30,000 && followers < 200`
  - `totalContributions > 50,000 && followers < 200`
  - `totalContributions > 200,000`
- Unqualified accounts render as **Unranked** (`null` ranks) — never compute fake national ranks from partial local `countDocuments()`.

## Before Opening a PR

- Run `./scripts/sync-server.sh` if you changed anything in `backend/src/`.
- Run `npm run build` in `frontend/` and ensure zero errors.
- Keep UI aligned with the neutral zinc + emerald design system (`app/globals.css` and `app/components/ui/DataPrimitives.js`).
- Never commit `.env`, `.env.local`, or real tokens.
