@echo off
setlocal

set "ROOT=%~dp0"
set "PYTHON=%ROOT%backend\venv\Scripts\python.exe"

if not exist "%PYTHON%" (
    echo [ERROR] Python virtual environment not found: %PYTHON%
    echo Create it with:
    echo   cd backend
    echo   python -m venv venv
    echo   venv\Scripts\python.exe -m pip install -r requirements.txt
    exit /b 1
)

if not exist "%ROOT%frontend\node_modules" (
    echo [ERROR] Frontend dependencies not installed.
    echo Run: cd frontend ^&^& npm install
    exit /b 1
)

echo Starting backend...
start "F1 Telemetry API" /D "%ROOT%backend" "%PYTHON%" run.py

timeout /t 2 /nobreak >nul

echo Starting frontend...
pushd "%ROOT%frontend"
call npm.cmd run dev
popd

endlocal
