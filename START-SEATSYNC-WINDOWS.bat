@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.env" (
  echo Missing backend\.env. Follow SETUP-WINDOWS.md and create it first.
  pause
  exit /b 1
)
if not exist "frontend\.env" (
  echo Missing frontend\.env. Follow SETUP-WINDOWS.md and create it first.
  pause
  exit /b 1
)
if not exist "backend\node_modules" (
  echo Backend dependencies are missing. Run npm install inside backend first.
  pause
  exit /b 1
)
if not exist "frontend\node_modules" (
  echo Frontend dependencies are missing. Run npm install inside frontend first.
  pause
  exit /b 1
)
start "SeatSync Backend" cmd /k "cd /d ""%~dp0backend"" && npm run dev"
timeout /t 3 /nobreak >nul
start "SeatSync Frontend" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"
echo SeatSync startup windows launched. Check the backend window first and open the Local Vite URL.
endlocal
