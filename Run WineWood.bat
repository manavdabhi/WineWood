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
echo.
echo  WineWood is opening in your browser: http://localhost:1420
echo  Keep this window open while you use it. Close it to stop WineWood.
echo.
call npm run dev -- --open
if errorlevel 1 goto :runfailed
exit /b 0

:open
start "" "http://localhost:1420"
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
