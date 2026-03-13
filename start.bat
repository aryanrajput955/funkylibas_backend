@echo off
echo ========================================
echo   Product Management System - Quick Setup
echo ========================================
echo.

REM Check if .env exists
if not exist ".env" (
    echo [ERROR] .env file not found!
    echo Please create a .env file using .env.example as template
    echo.
    echo Required variables:
    echo   - MONGODB_URI
    echo   - JWT_SECRET
    echo   - AWS_REGION
    echo   - AWS_ACCESS_KEY_ID
    echo   - AWS_SECRET_ACCESS_KEY
    echo   - AWS_S3_BUCKET_NAME
    echo.
    pause
    exit /b 1
)

echo [1/2] Installing dependencies...
call npm install
if errorlevel 1 (
    echo [ERROR] Failed to install dependencies
    pause
    exit /b 1
)
echo.

echo [2/2] Starting development server...
echo.
echo ========================================
echo   Server will start on http://localhost:3010
echo   Press Ctrl+C to stop the server
echo ========================================
echo.
call npm run dev
