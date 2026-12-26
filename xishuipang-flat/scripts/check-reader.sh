#!/bin/bash
# Run offline with the client and server dev dependencies already installed.
set -euo pipefail
cd "$(dirname "$0")/.."
export EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 EXPO_NO_DOTENV=1
mkdir -p .expo/build
npm run reader:prepare
npm run typecheck
(cd server && npm run test:reader && node test-cache.mjs && node test-accounts.mjs && node verify-reader.mjs --contract && node seed-review.mjs)
bash tests/oppo.sh
npm run reader:test
node tests/playback.cjs
node ../mobile/tools/audio.cjs export all .expo/build/test-articles.json
./node_modules/.bin/expo export --platform all --max-workers 2 --output-dir .expo/reader-export
