@echo off
chcp 65001 >nul
setlocal
title DualSense Overlay Studio - Windows .exe Maker

echo ==================================================
echo   DualSense Overlay Studio - Windows .exe bouwen
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [FOUT] Node.js is nog niet geinstalleerd.
  echo Download Node.js (LTS) op https://nodejs.org en start dit bestand opnieuw.
  pause
  exit /b 1
)

echo [1/4] Web-app dependencies installeren...
cd /d "%~dp0.."
call npm install
if errorlevel 1 goto :error

echo.
echo [2/4] Web-app bouwen...
call npm run build
if errorlevel 1 goto :error

echo.
echo [3/4] Desktop bestanden klaarzetten...
if exist "%~dp0dist" rmdir /s /q "%~dp0dist"
xcopy /E /I /Q "%~dp0..\dist" "%~dp0dist" >nul
if errorlevel 1 goto :error

echo.
echo [4/4] Windows .exe compileren (dit duurt 1-2 minuten)...
cd /d "%~dp0"
call npm install
if errorlevel 1 goto :error
call npm run build:win
if errorlevel 1 goto :error

echo.
echo ==================================================
echo   KLAAR! Je .exe staat in de map desktop\release\
echo   - DualSense-Overlay-Studio-Portable.exe
echo   - DualSense-Overlay-Studio-Setup.exe
echo ==================================================
explorer "%~dp0release"
pause
exit /b 0

:error
echo.
echo [FOUT] Het bouwen is mislukt. Controleer de melding hierboven.
pause
exit /b 1
