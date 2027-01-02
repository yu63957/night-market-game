@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Night Market Game - One Click Start
echo ==========================================
echo  Night Market Game - One Click Start
echo  Do NOT close this window while playing.
echo ==========================================
where bun >nul 2>nul
if errorlevel 1 (
  echo Bun not found. Installing Bun - internet required...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"
  set "PATH=%USERPROFILE%\.bun\bin;%PATH%"
)
where bun >nul 2>nul
if errorlevel 1 (
  echo [FAIL] Bun install failed. Install from https://bun.sh then run play.cmd again.
  pause
  exit /b 1
)
echo Installing dependencies - first run needs internet, please wait...
call bun install --frozen-lockfile
if errorlevel 1 (
  echo Frozen install failed, trying normal install...
  call bun install
)
if errorlevel 1 (
  echo [FAIL] Dependency install failed. Check your internet and run play.cmd again.
  pause
  exit /b 1
)
echo Building game...
call bun run build
if errorlevel 1 (
  echo [FAIL] Build failed. The message above is the reason. Please screenshot it.
  pause
  exit /b 1
)
if not exist "client\dist\index.html" (
  echo [FAIL] Build done but client\dist\index.html is missing.
  pause
  exit /b 1
)
set PORT=3000
echo Starting server, browser opens when ready...
start "night-market-server" /b bun ./server/src/http.ts > server.log 2>&1
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0;$i -lt 60;$i++){ try { $r=Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:3000/api/health; if($r.StatusCode -eq 200){$ok=$true; break} } catch {}; Start-Sleep -Milliseconds 500 }; if($ok){ exit 0 } else { exit 1 }"
if errorlevel 1 (
  echo [FAIL] Server did not start in 30 seconds. Log:
  type server.log
  echo.
  echo Common causes: port 3000 in use, firewall, or bad unzip path.
  echo Check http://localhost:3000/api/health in your browser.
  pause
  exit /b 1
)
echo Server ready. Opening http://localhost:3000
start "" http://localhost:3000
echo.
echo Game is running. Do NOT close this window. Press Ctrl+C to stop.
echo If the browser is blank, wait 3 seconds and refresh.
:waitloop
timeout /t 3600 /nobreak >nul
goto waitloop
