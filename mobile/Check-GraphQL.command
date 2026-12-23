#!/bin/bash
set -euo pipefail
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "$(dirname "$0")"
root=$PWD
cd ../xishuipang-flat/server
if [ ! -d node_modules ]; then npm ci; fi
npm run build
if [ -n "${STREAM_GRAPHQL_URL:-}" ]; then
  node verify-reader.mjs
  cd "$root"
  node build.cjs
  open Site/index.html
  exit
fi
if [ -z "${MONGO_URI:-}" ] && [ ! -f .env ]; then
  echo '请在 xishuipang-flat/server/.env 配置 MONGO_URI 和 MONGO_DB，使用已轮换的只读凭据。'
  exit 1
fi
(cd "$root" && node build.cjs)
exec node verify-reader.mjs --preview --open
