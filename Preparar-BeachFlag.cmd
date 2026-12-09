@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\preparar.ps1"
if errorlevel 1 (
  pause
  exit /b 1
)
call "%~dp0Iniciar-BeachFlag.cmd"
