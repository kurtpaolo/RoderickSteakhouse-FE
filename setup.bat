@echo off
setlocal enabledelayedexpansion
title Roderick Steak House - Frontend Setup

set "FE_DIR=%~dp0"
if "%FE_DIR:~-1%"=="\" set "FE_DIR=%FE_DIR:~0,-1%"

echo.
echo ============================================================
echo   Roderick Steak House - Frontend Dependency Installer
echo ============================================================
echo.

if not exist "%FE_DIR%\package.json" (
    echo [ERROR] package.json not found in "%FE_DIR%".
    goto :fail
)

call :add_common_paths

:: [1/2] Node.js LTS & npm (install via winget if missing)
echo [1/2] Checking Node.js and npm...
where node >nul 2>&1
if errorlevel 1 (
    echo       Node.js not found. Installing Node.js LTS via winget...
    where winget >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] winget is not available. Install Node.js LTS from https://nodejs.org/ and try again.
        goto :fail
    )
    winget install --id OpenJS.NodeJS.LTS -e --source winget --accept-package-agreements --accept-source-agreements
    if errorlevel 1 (
        echo [ERROR] Automatic Node.js installation failed.
        goto :fail
    )
    call :refresh_path
    call :add_common_paths
    where node >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Node.js was installed but could not be found in PATH yet.
        echo         Close this window, open a new Command Prompt, and run setup.bat again.
        goto :fail
    )
)

for /f "delims=" %%v in ('node -v') do echo       - Node %%v ready
for /f "delims=" %%v in ('call npm -v') do echo       - npm %%v ready

:: Allow npm.ps1 in PowerShell on fresh Windows installs (CurrentUser only, no admin needed)
powershell -NoProfile -Command ^
    "if ((Get-ExecutionPolicy -Scope CurrentUser) -in @('Undefined','Restricted')) { " ^
    "  Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force; " ^
    "  Write-Host '      - Enabled PowerShell RemoteSigned policy so npm works in PowerShell' " ^
    "}"

:: [2/2] Install Vue / Vite packages
echo.
echo [2/2] Installing Frontend packages...
pushd "%FE_DIR%"
call npm install
if errorlevel 1 (
    popd
    echo [ERROR] npm install failed.
    goto :fail
)
popd

echo.
echo ============================================================
echo   Frontend setup complete.
echo ============================================================
echo.
echo NOTE: .env was NOT created or modified. Place your .env file here if needed.
echo Open a NEW terminal in this folder and run:
echo   npm run dev
echo.
pause
exit /b 0

:add_common_paths
if exist "C:\Program Files\nodejs\node.exe" set "PATH=%PATH%;C:\Program Files\nodejs"
if exist "%LOCALAPPDATA%\Microsoft\WinGet\Links" set "PATH=%PATH%;%LOCALAPPDATA%\Microsoft\WinGet\Links"
exit /b 0

:refresh_path
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do (
    set "PATH=%%p"
)
exit /b 0

:fail
echo.
echo ============================================================
echo   Frontend setup stopped because of an error above.
echo ============================================================
echo.
pause
exit /b 1
