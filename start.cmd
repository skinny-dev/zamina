@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get version 22 or newer from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
node -e "process.exit(+process.versions.node.split('.')[0] < 22 ? 1 : 0)"
if errorlevel 1 (
  echo Node.js 22 or newer is needed. Get it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
call npx --yes pnpm@10.28.0 install --frozen-lockfile
if errorlevel 1 (
  echo Install failed. Check the internet connection and run this file again.
  pause
  exit /b 1
)
call npx --yes pnpm@10.28.0 local
pause
