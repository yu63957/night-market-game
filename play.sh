#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "Night Market Game - One Click Start"
echo "Do NOT close this window while playing."
if ! command -v bun >/dev/null 2>&1; then
  echo "Bun not found. Installing Bun - internet required..."
  curl -fsSL https://bun.sh/install | bash
  export PATH="$HOME/.bun/bin:$PATH"
fi
bun install --frozen-lockfile || bun install
bun run build
if [ ! -f client/dist/index.html ]; then
  echo "[FAIL] Build done but client/dist/index.html is missing."
  exit 1
fi
echo "Starting server, browser opens when ready..."
PORT=3000 bun ./server/src/http.ts > server.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT INT TERM
ok=0
for i in $(seq 1 60); do
  if curl -fsS --max-time 2 http://localhost:3000/api/health >/dev/null 2>&1; then ok=1; break; fi
  if ! kill -0 $SERVER_PID 2>/dev/null; then break; fi
  sleep 0.5
done
if [ "$ok" != "1" ]; then
  echo "[FAIL] Server did not start in 30 seconds. Log:"
  cat server.log || true
  echo "Common causes: port 3000 in use or firewall. Check http://localhost:3000/api/health"
  exit 1
fi
echo "Server ready. Opening http://localhost:3000"
(command -v open >/dev/null && open http://localhost:3000) || (command -v xdg-open >/dev/null && xdg-open http://localhost:3000) || true
echo "Game is running. Do NOT close this window. Press Ctrl+C to stop."
wait $SERVER_PID
