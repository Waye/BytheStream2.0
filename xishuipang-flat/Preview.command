#!/bin/bash
# Start the same developer client as the web app. Only loopback, no LAN exposure.
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.nvm/versions/node/v20.19.4/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
export EXPO_NO_TELEMETRY=1
export EXPO_OFFLINE=1
mkdir -p .expo/build
npm run reader:prepare
app="ios/build/Derived/Build/Products/Debug-iphonesimulator/Preview.app"
log="$PWD/.expo/build"
if ! curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1 && [ -f server/.env ] && [ -z "${EXPO_PUBLIC_GRAPHQL_URL:-}" ]; then
  (cd server && npm run build && exec node verify-reader.mjs --preview) >"$log/graphql.log" 2>&1 &
  graph=$!
fi
export EXPO_PUBLIC_GRAPHQL_URL="${EXPO_PUBLIC_GRAPHQL_URL:-http://127.0.0.1:4000/graphql}"
if curl -fsS http://127.0.0.1:8081/status >/dev/null 2>&1; then
  echo '端口 8081 已占用，请先检查当前 Metro 进程。'
  if [ -n "${graph:-}" ]; then kill "$graph" 2>/dev/null || true; fi
  exit 1
fi
./node_modules/.bin/expo start --dev-client --localhost --port 8081 >"$log/metro.log" 2>&1 &
metro=$!
cleanup(){
  kill "$metro" 2>/dev/null || true
  if [ -n "${graph:-}" ]; then kill "$graph" 2>/dev/null || true; fi
}
trap cleanup EXIT
trap 'exit 0' INT TERM
for i in {1..60}; do
  if curl -fsS http://127.0.0.1:8081/status >/dev/null 2>&1; then break; fi
  if ! kill -0 "$metro" 2>/dev/null; then tail -20 "$log/metro.log"; exit 1; fi
  sleep 1
done
echo "http://localhost:8081 · Ctrl+C 停止本次服务"
open http://localhost:8081/
if [ -d "$app" ]; then
  (
    set -e
    sim=$(xcrun simctl list devices available -j | node -e '
      const all=Object.values(JSON.parse(require("fs").readFileSync(0)).devices).flat().filter(s=>s.name.startsWith("iPhone"))
      const sim=all.find(s=>s.state==="Booted")||all.find(s=>s.name==="iPhone 13 mini")||all[0]
      if(!sim)process.exit(1)
      console.log(sim.udid)')
    xcrun simctl boot "$sim" || true
    open -a Simulator --args -CurrentDeviceUDID "$sim"
    xcrun simctl bootstatus "$sim" -b
    xcrun simctl install "$sim" "$app"
    xcrun simctl openurl "$sim" "exp+xishuipang://expo-development-client/?url=http%3A%2F%2F127.0.0.1%3A8081"
    echo "Preview installed"
  ) >"$log/simulator.log" 2>&1 &
fi
wait "$metro"
