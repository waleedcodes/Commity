<!-- [Commity Phase 2: Implement] SETUP.md -->
# Setup Guide

Run Commity locally either as a **unified Next.js app** (recommended — includes all UI pages and `/api/*` serverless routes) or with the standalone **Express backend**.

## Prerequisites

- **Node.js** v18+ (tested on Node 20 and Node 26)
- **MongoDB** (MongoDB Atlas URI or local MongoDB v6+)
- **GitHub Personal Access Token** (`read:user` and `public_repo` scopes recommended)

---

## 1. Environment Variables

Copy the example templates:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Key variables in `frontend/.env.local` (and `backend/.env`):

| Variable | Description | Example |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Keep `/api` for same-origin Next.js routes | `/api` |
| `MONGODB_URI` | MongoDB connection string (append `/commity` before `?` for dedicated DB) | `mongodb+srv://.../commity?appName=Cluster0` |
| `GITHUB_TOKEN` | GitHub PAT for REST & GraphQL | `ghp_...` |
| `GITHUB_TOKENS` | Optional comma-separated token pool for round-robin rotation | `ghp_1,ghp_2` |
| `GITHUB_MAX_CONCURRENCY` | Max simultaneous GitHub requests per instance | `8` |
| `REDIS_URL` | Optional Redis connection for shared cache | `redis://localhost:6379` |
| `RANKING_REGIONS` | Regions synced by `sync-weekly.js` | `Pakistan,United States,India,...` |

> **Never commit `.env` or `.env.local`.** Both are ignored by `.gitignore`.

---

## 2. Run the Unified Next.js Application

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## 3. (Optional) Populate Verified Regional Rankings

To build a live `RankingSnapshot` (Top 256 developers, 70+ followers, anomaly-filtered) for a region:

```bash
cd backend
npm install
node scripts/syncAuthenticLeaderboard.js "Pakistan" 5
```

Pass any country name as the first argument and search page count (`1–10`, 100 candidates/page) as the second.

---

## 4. (Optional) Run Standalone Express Backend

If you prefer running Express separately on port `5001`:

```bash
cd backend
npm install
npm run dev
```

And set `NEXT_PUBLIC_API_URL=http://localhost:5001/api` in `frontend/.env.local`.

---

## 5. GitHub Actions Automated Weekly Sync

Commity's [weekly-sync.yml](.github/workflows/weekly-sync.yml) runs automatically every **Monday at 02:00 UTC** (from the repository's default branch).

Configure these secrets in GitHub **Settings → Secrets and variables → Actions**:
- `MONGODB_URI`
- `COMMITY_GITHUB_TOKEN` (or `COMMITY_GITHUB_TOKENS` for a comma-separated token pool)

---

## 6. Editing Backend Logic

Always edit shared backend files inside `backend/src/`, then sync to `frontend/server/`:

```bash
./scripts/sync-server.sh
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for testing and PR guidelines.
