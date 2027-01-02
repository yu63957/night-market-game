#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "老闆來一份 - 一鍵啟動"
echo "啟動後請不要關閉這個視窗，關掉遊戲就停了。"
if ! command -v bun >/dev/null 2>&1; then
  echo "找不到 Bun，正在安裝（需要網路）..."
  curl -fsSL https://bun.sh/install | bash
  export PATH="$HOME/.bun/bin:$PATH"
fi
bun install --frozen-lockfile || bun install
bun run build
if [ ! -f client/dist/index.html ]; then
  echo "[失敗] 建置完成但找不到 client/dist/index.html，首頁會空白。"
  exit 1
fi
echo "啟動伺服器中，等它準備好才開瀏覽器..."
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
  echo "[失敗] 伺服器 30 秒內沒有起來，log 如下："
  cat server.log || true
  echo "常見原因：埠 3000 被占用、防火牆擋住。可先開 http://localhost:3000/api/health 檢查。"
  exit 1
fi
echo "伺服器已就緒，開啟瀏覽器 http://localhost:3000"
(command -v open >/dev/null && open http://localhost:3000) || (command -v xdg-open >/dev/null && xdg-open http://localhost:3000) || true
echo "遊戲運行中。不要關閉這個視窗；要停止遊戲按 Ctrl+C。"
wait $SERVER_PID
