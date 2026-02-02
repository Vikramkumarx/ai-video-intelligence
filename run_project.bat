@echo off
title AI Video Intelligence Platform - Launcher

echo ===================================================
echo   Starting AI Video Intelligence Platform
echo ===================================================
echo.

echo [1/3] Checking dependencies...
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo Error: Python is not installed or not in PATH.
    pause
    exit /b
)
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo Error: Node.js/npm is not installed or not in PATH.
    pause
    exit /b
)

echo [2/3] Starting Backend Server (Port 5001)...
start "AI Backend Server" cmd /k "cd backend && pip install -r requirements.txt && python app.py"

echo [3/3] Starting Frontend Interface...
echo Waiting for backend to initialize...
timeout /t 5 >nul
start "AI Frontend Client" cmd /k "cd frontend && npm install && npm run dev"

echo.
echo ===================================================
echo   System Launched!
echo   Open your browser to: http://localhost:5173
echo ===================================================
echo.
pause
