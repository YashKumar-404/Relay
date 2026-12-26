@echo off
setlocal
cd /d "%~dp0"
where npx.cmd >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.14 or newer with npm and try again.
  pause
  exit /b 1
)
echo Deploying Relay to Vercel. Check the account and project in the prompts.
call npx.cmd --yes vercel@latest deploy --prod
if errorlevel 1 (
  echo Deployment did not complete. Check the Vercel messages above.
  pause
  exit /b 1
)
pause
