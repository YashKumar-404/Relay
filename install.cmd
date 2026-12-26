@echo off
setlocal
set "dest=C:\Github\Relay"
cd /d "%~dp0"
if /i "%CD%"=="%dest%" goto launch
if exist "%dest%" (
  echo %dest% already exists. No files were changed. Use run.cmd inside the extracted folder.
  pause
  exit /b 1
)
mkdir "%dest%"
if errorlevel 1 goto fail
robocopy "." "%dest%" /E /XJ /XD data node_modules dist .git /XF .env .env.* *.log /NFL /NDL /NJH /NJS
if errorlevel 8 goto fail
:launch
call "%dest%\run.cmd"
exit /b %errorlevel%
:fail
echo Could not copy Relay to %dest%. Run run.cmd directly in the extracted folder.
pause
exit /b 1
