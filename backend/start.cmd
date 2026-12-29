@echo off
setlocal
cd /d "%~dp0.."
if not exist "backend\.venv\Scripts\python.exe" (
  python -m venv backend\.venv
  if errorlevel 1 exit /b 1
)
rem The API ends with 75 when its files were updated, and is started again here.
set "STAMP=backend\.venv\installed.lock"
set "PY=backend\.venv\Scripts\python.exe"
:again
fc /b "%STAMP%" backend\requirements.lock >nul 2>&1
if errorlevel 1 (
  "%PY%" -m pip install -r backend\requirements.lock
  if errorlevel 1 exit /b 1
  copy /y backend\requirements.lock "%STAMP%" >nul
)
"%PY%" -m backend.serve
if %errorlevel%==75 goto :again
