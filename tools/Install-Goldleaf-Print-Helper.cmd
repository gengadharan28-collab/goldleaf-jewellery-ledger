@echo off
setlocal
title Goldleaf Citizen CT-D150 & Universal Thermal Print Helper Installer
set "GLDIR=%LOCALAPPDATA%\Goldleaf"
if not exist "%GLDIR%" mkdir "%GLDIR%"

echo ================================================================
echo  Goldleaf Citizen CT-D150 ^& Universal Thermal Print Helper
echo  Supports USB, Wi-Fi / Network, and Bluetooth Windows Printers
echo ================================================================
echo.
echo [1/4] Stopping any older Goldleaf Print Helper...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 17655 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"

echo [2/4] Downloading latest Goldleaf Citizen Print Helper...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -UseBasicParsing 'https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/tools/Goldleaf-Citizen-Print-Helper.ps1?v=2.34.0' -OutFile '%GLDIR%\Goldleaf-Citizen-Print-Helper.ps1'"
if errorlevel 1 (
  echo ERROR: Could not download the Goldleaf print helper. Check internet connection.
  pause
  exit /b 1
)

echo [3/4] Adding Windows Startup auto-run shortcut...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\Goldleaf Citizen Print Helper.lnk');$s.TargetPath='powershell.exe';$s.Arguments='-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File ""%LOCALAPPDATA%\Goldleaf\Goldleaf-Citizen-Print-Helper.ps1""';$s.WorkingDirectory='%GLDIR%';$s.Save()"

echo [4/4] Starting Goldleaf Print Bridge and checking printer status...
start "" powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%GLDIR%\Goldleaf-Citizen-Print-Helper.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 3; try { $st = Invoke-RestMethod 'http://127.0.0.1:17655/status?printer=CITIZEN%20CT-D150' -TimeoutSec 5; Write-Host ''; Write-Host 'Bridge Status : RUNNING (v2.34.0 - Dark Bold Thermal Density)' -ForegroundColor Green; Write-Host ('Printer       : ' + $st.printer + ' [' + $st.connectionType + ' ' + $st.port + ']'); if ($st.online) { Write-Host 'Connection    : ONLINE - Ready to receive Laptop + Mobile prints!' -ForegroundColor Green } else { Write-Host 'Connection    : OFFLINE - Plug in USB / Wi-Fi / Bluetooth printer and power ON!' -ForegroundColor Yellow }; if ($st.onlinePrinters) { Write-Host ('Online Printers: ' + ($st.onlinePrinters -join ', ')) } } catch { Write-Host 'Bridge starting in background... Please wait 3 seconds and test printing.' -ForegroundColor Yellow }"

echo.
echo Setup complete! Keep Goldleaf open on this PC to auto-print from ANY phone or other laptop.
pause
