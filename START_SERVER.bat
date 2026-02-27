@echo off
REM ===== StudyMate AI - Windows Quick Start =====
REM This script starts a local web server for StudyMate AI

echo.
echo ╔════════════════════════════════════════════╗
echo ║     StudyMate AI - Quick Start Server       ║
echo ╚════════════════════════════════════════════╝
echo.

REM Get current directory
cd /d \"%~dp0\"

REM Check if Python is installed
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️  Python not found. Trying Python 3...
    python3 --version >nul 2>&1
    if %errorlevel% neq 0 (
        echo ❌ Error: Python is not installed or not in PATH
        echo.
        echo To fix this:
        echo 1. Download Python from https://www.python.org/downloads/
        echo 2. Install and check \"Add Python to PATH\"
        echo 3. Restart this script
        echo.
        pause
        exit /b 1
    )
    set PYTHON=python3
) else (
    set PYTHON=python
)

REM Start server
echo ✓ Starting web server...
echo.
echo 📍 StudyMate AI is running at:
echo    🌐 Local: http://localhost:8000
echo    🖥️  This PC: http://127.0.0.1:8000
echo.
echo 📱 To access from another device on same WiFi:
echo    1. Open Command Prompt
echo    2. Type: ipconfig
echo    3. Look for \"IPv4 Address\" (e.g., 192.168.x.x)
echo    4. Visit: http://[YOUR-IP]:8000
echo.
echo ⌨️  Press Ctrl+C to stop the server
echo.
echo ════════════════════════════════════════════
echo.

%PYTHON% -m http.server 8000

if %errorlevel% neq 0 (
    echo.
    echo ❌ Server failed to start
    echo Try running as administrator or check Python installation
    pause
)
