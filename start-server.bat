@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed or is not available in PATH.
  echo Install Node.js 22.13.0 or newer, then run this file again.
  pause
  exit /b 1
)
start "Kitsune" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
call npm start
pause
