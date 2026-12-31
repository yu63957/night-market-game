@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where bun >nul 2>&1
if errorlevel 1 (
  echo Install Bun from https://bun.sh and reopen this file.
  pause
  exit /b 1
)
call bun run play
if errorlevel 1 (
  pause
  exit /b 1
)
