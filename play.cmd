@echo off
chcp 65001 >nul
cd /d %~dp0
echo 老闆來一份 - 一鍵啟動
where bun >nul 2>nul
if errorlevel 1 (
  echo 找不到 Bun，正在安裝（需要網路）...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"
  set "PATH=%USERPROFILE%\.bun\bin;%PATH%"
)
where bun >nul 2>nul
if errorlevel 1 (
  echo Bun 安裝失敗，請手動安裝 https://bun.sh 後再雙擊一次。
  pause
  exit /b 1
)
echo 安裝相依套件...
call bun install --frozen-lockfile
if errorlevel 1 call bun install
echo 建置遊戲...
call bun run build
if errorlevel 1 ( echo 建置失敗 & pause & exit /b 1 )
echo 啟動中，瀏覽器將開啟 http://localhost:3000
start "" http://localhost:3000
set PORT=3000
bun ./server/src/http.ts
pause
