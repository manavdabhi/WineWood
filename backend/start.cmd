@echo off
setlocal
cd /d "%~dp0.."
if not exist "backend\.venv\Scripts\python.exe" (
  python -m venv backend\.venv
  if errorlevel 1 exit /b 1
)
rem The API ends with 75 when its files were updated, and is started again here.
set "WINEWOOD_RESTART=1"
set "PY=backend\.venv\Scripts\python.exe"
:again
"%PY%" -m pip install -r backend\requirements.txt
if errorlevel 1 exit /b 1
"%PY%" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --workers 1
if %errorlevel%==75 goto :again
