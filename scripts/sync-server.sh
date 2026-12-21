#!/usr/bin/env bash
set -euo pipefail

# Single-source sync: copy shared domain logic from backend/src -> frontend/server
# Preserves serverless-specific frontend/server files (adapter.js, config/database.js, utils/logger.js)
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT_DIR/backend/src"
DEST="$ROOT_DIR/frontend/server"

for dir in controllers middleware models services; do
  mkdir -p "$DEST/$dir"
  cp -f "$SRC/$dir/"*.js "$DEST/$dir/"
done

cp -f "$SRC/config/constants.js" "$DEST/config/constants.js"
cp -f "$SRC/config/github.js" "$DEST/config/github.js"
cp -f "$SRC/utils/cache.js" "$DEST/utils/cache.js"
cp -f "$SRC/utils/helpers.js" "$DEST/utils/helpers.js"

echo "Synced backend/src -> frontend/server"
