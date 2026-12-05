@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.13 or newer from https://nodejs.org/ first.
  pause
  exit /b 1
)
node -e "let [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=13?0:1)"
if errorlevel 1 (
  echo Node.js 22.13 or newer is required.
  pause
  exit /b 1
)
if not exist node_modules\.bin\next.cmd (
  call npm install
  if errorlevel 1 (
    echo npm install failed. Check your internet connection or npm proxy settings.
    pause
    exit /b 1
  )
)
echo Open http://localhost:3000/play in your browser.
call npm run dev
pause
