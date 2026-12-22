@echo off
setlocal
set "PSModulePath="
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -File "%~dp0MYSQL-LOCAL.ps1"
if errorlevel 1 pause
endlocal
