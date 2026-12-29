@echo off
setlocal
title WineWood
cd /d "%~dp0"

if not exist "package.json" goto :wrongfolder

node -v >nul 2>nul
if errorlevel 1 goto :nonode
node -e "const v=process.versions.node.split('.').map(Number);process.exit((v[0]===20&&v[1]>=19)||(v[0]===22&&v[1]>=12)||v[0]>22?0:1)"
if errorlevel 1 goto :oldnode

rem Already running? Just open it.
node -e "fetch('http://localhost:1420').then(r=>r.text()).then(t=>process.exit(t.includes('WineWood')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 goto :open

rem Install on the first run, and again only if the package list changes.
if not exist "node_modules\.winewood-lock" goto :install
fc /b "package-lock.json" "node_modules\.winewood-lock" >nul 2>nul
if errorlevel 1 goto :install
goto :run

:install
echo.
echo  Getting WineWood ready. This needs internet and happens only once...
echo.
call npm ci
if errorlevel 1 goto :installfailed
copy /y "package-lock.json" "node_modules\.winewood-lock" >nul

:run
call :api
echo.
echo  WineWood is opening in full screen. Its address is http://localhost:1420
echo  Leave it with the X at the top right, or Alt+F4. F11 turns full screen on and off.
echo  Keep both black windows open while you use it. Close them to stop WineWood.
echo.
start "" /b node tools\open.mjs
call npm run dev
if errorlevel 1 goto :runfailed
exit /b 0

:open
call :api
node tools\open.mjs
exit /b 0

:api
rem The API server runs in its own small window. Leave it alone if it is already up.
if not exist "backend\start.cmd" exit /b 0
node -e "fetch('http://127.0.0.1:8000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 exit /b 0
python -c "import sys;sys.exit(sys.version_info<(3,11))" >nul 2>nul
if errorlevel 1 goto :nopython
echo.
echo  Starting the WineWood API in a second window. The first time takes a few minutes.
start "WineWood API" /min cmd /k backend\start.cmd
exit /b 0

:nopython
echo.
echo  The API needs Python 3.12, which was not found on this computer.
echo  WineWood will still open, but it cannot create anything until you install
echo  Python from https://www.python.org/downloads/ and run this again.
echo  Tick "Add python.exe to PATH" in the installer.
exit /b 0

:wrongfolder
echo.
echo  This file must stay inside the WineWood folder, next to package.json.
echo  If you opened it from a zip, extract the whole zip first.
goto :stop

:nonode
echo.
echo  WineWood needs Node.js, which is not installed on this computer.
echo  Opening the download page. Install the LTS version, then run this again.
start "" "https://nodejs.org/en/download"
goto :stop

:oldnode
echo.
echo  Your Node.js is too old for WineWood. Opening the download page.
echo  Install the LTS version, then run this again.
start "" "https://nodejs.org/en/download"
goto :stop

:installfailed
echo.
echo  The setup did not finish. Check your internet connection and run this again.
goto :stop

:runfailed
echo.
echo  WineWood stopped because of the problem shown above.

:stop
echo.
pause
exit /b 1
