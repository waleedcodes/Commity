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
