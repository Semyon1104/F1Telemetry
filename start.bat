@echo off
cd /d "%~dp0backend"
start python run.py
timeout /t 2 /nobreak > nul
cd /d "%~dp0frontend"
npm run dev