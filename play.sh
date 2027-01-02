#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "老闆來一份 - 一鍵啟動"
if ! command -v bun >/dev/null 2>&1; then
  echo "找不到 Bun，正在安裝（需要網路）..."
  curl -fsSL https://bun.sh/install | bash
  export PATH="$HOME/.bun/bin:$PATH"
fi
bun install --frozen-lockfile || bun install
bun run build
echo "啟動中：http://localhost:3000"
( sleep 2; (command -v open >/dev/null && open http://localhost:3000) || (command -v xdg-open >/dev/null && xdg-open http://localhost:3000) || true ) &
PORT=3000 exec bun ./server/src/http.ts
