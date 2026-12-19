@echo off
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Rescue-Update-4.1.ps1" %*
echo.
pause
