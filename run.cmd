@echo off
setlocal
cd /d "%~dp0"
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=14?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Relay requires Node.js 22.14 or later with npm. Install Node.js LTS and try again.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  echo Installing Relay dependencies...
  call npm.cmd ci --include=dev --no-audit --no-fund
  if errorlevel 1 goto fail
)
if not exist "dist\index.html" (
  echo Building Relay...
  call npm.cmd run build
  if errorlevel 1 goto fail
)
if not defined PORT set PORT=4200
echo Open http://127.0.0.1:%PORT% when the server is ready.
call npm.cmd start
if errorlevel 1 goto fail
exit /b 0
:fail
echo Could not start Relay. See the error above.
pause
exit /b 1
