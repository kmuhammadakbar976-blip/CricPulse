@echo off
setlocal
set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
cd /d "%~dp0"
echo Starting CricPulse Offline Desktop App...
call npm.cmd run desktop
endlocal
