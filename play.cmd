@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
title 老闆來一份 - 一鍵啟動
echo ==========================================
echo  老闆來一份 - 一鍵啟動
echo  啟動後請不要關閉這個黑色視窗，關掉遊戲就停了。
echo ==========================================
where bun >nul 2>nul
if errorlevel 1 (
  echo 找不到 Bun，正在安裝（需要網路）...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"
  set "PATH=%USERPROFILE%\.bun\bin;%PATH%"
)
where bun >nul 2>nul
if errorlevel 1 (
  echo [失敗] Bun 安裝失敗。請手動安裝 https://bun.sh 後再雙擊 play.cmd。
  pause
  exit /b 1
)
echo 安裝相依套件（第一次需要網路，請等它跑完）...
call bun install --frozen-lockfile
if errorlevel 1 (
  echo frozen 安裝失敗，改用一般安裝...
  call bun install
)
if errorlevel 1 (
  echo [失敗] 相依套件安裝失敗。請確認網路後再雙擊一次；上方紅字就是原因。
  pause
  exit /b 1
)
echo 建置遊戲...
call bun run build
if errorlevel 1 (
  echo [失敗] 建置失敗，上方訊息就是原因。請截圖回報。
  pause
  exit /b 1
)
if not exist "client\dist\index.html" (
  echo [失敗] 建置完成但找不到 client\dist\index.html，首頁會空白。請截圖回報。
  pause
  exit /b 1
)
set PORT=3000
echo 啟動伺服器中，等它準備好才開瀏覽器...
start "night-market-server" /b bun ./server/src/http.ts > server.log 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0;$i -lt 60;$i++){ try { $r=Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:3000/api/health; if($r.StatusCode -eq 200){$ok=$true; break} } catch {}; Start-Sleep -Milliseconds 500 }; if($ok){ exit 0 } else { exit 1 }"
if errorlevel 1 (
  echo [失敗] 伺服器 30 秒內沒有起來，log 如下：
  type server.log
  echo.
  echo 常見原因：埠 3000 被其他程式占用（先關掉它）、防火牆擋住、或解壓縮路徑有問題。
  echo 可先開 http://localhost:3000/api/health 看有沒有回應。
  pause
  exit /b 1
)
echo 伺服器已就緒，開啟瀏覽器 http://localhost:3000
start "" http://localhost:3000
echo.
echo 遊戲運行中。不要關閉這個視窗；要停止遊戲按 Ctrl+C 或關閉視窗。
echo 若瀏覽器空白：等 3 秒重新整理，或開 http://localhost:3000/api/health 檢查。
:waitloop
timeout /t 3600 /nobreak >nul
goto waitloop
