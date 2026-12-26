#!/bin/bash
# Only check the reader API. Preview.command starts the UI separately.
set -euo pipefail
cd "$(dirname "$0")/../xishuipang-flat"
export PATH="$HOME/.nvm/versions/node/v20.19.4/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
[ -d node_modules ] || npm ci
cd server
[ -d node_modules ] || npm ci
npm run build
if [ -n "${STREAM_GRAPHQL_URL:-}" ]; then exec node verify-reader.mjs; fi
exec node verify-reader.mjs --preview
