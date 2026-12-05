@echo off
setlocal
title Goldleaf Citizen CT-D150 & Universal Thermal Print Helper Installer (USB + LAN)
set "GLDIR=%LOCALAPPDATA%\Goldleaf"
if not exist "%GLDIR%" mkdir "%GLDIR%"

echo ====================================================================
echo  Goldleaf Citizen CT-D150 ^& Universal Thermal Print Helper (v2.38.1)
echo  Secured: Origin Lock + RFC-1918 LAN Only + Strict PNG + Direct LAN 9100
echo ====================================================================
echo.
echo [1/4] Stopping any older Goldleaf Print Helper...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 17655 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"

echo [2/4] Downloading latest Secured Goldleaf USB + LAN Print Helper (v2.38.1)...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -UseBasicParsing 'https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/tools/Goldleaf-Citizen-Print-Helper.ps1?v=2.38.1' -OutFile '%GLDIR%\Goldleaf-Citizen-Print-Helper.ps1'"
if errorlevel 1 (
  echo ERROR: Could not download the Goldleaf print helper. Check internet connection.
  pause
  exit /b 1
)

echo [3/4] Adding Windows Startup auto-run shortcut...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup')+'\Goldleaf Citizen Print Helper.lnk');$s.TargetPath='powershell.exe';$s.Arguments='-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File ""%LOCALAPPDATA%\Goldleaf\Goldleaf-Citizen-Print-Helper.ps1""';$s.WorkingDirectory='%GLDIR%';$s.Save()"

echo [4/4] Starting Goldleaf Print Bridge and scanning USB + LAN printers...
start "" powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%GLDIR%\Goldleaf-Citizen-Print-Helper.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Start-Sleep -Seconds 3; try { $h = Invoke-RestMethod 'http://127.0.0.1:17655/health' -TimeoutSec 5; $lan = Invoke-RestMethod 'http://127.0.0.1:17655/lan-scan' -TimeoutSec 8; $st = Invoke-RestMethod 'http://127.0.0.1:17655/status?printer=CITIZEN%20CT-D150&fresh=1' -TimeoutSec 5; Write-Host ''; Write-Host ('Bridge Status : RUNNING (v' + $h.version + ' - USB + Direct LAN Port 9100)') -ForegroundColor Green; if ($lan.printers -and $lan.printers.Count -gt 0) { Write-Host 'LAN Printers  :' -ForegroundColor Cyan; foreach ($lp in $lan.printers) { Write-Host ('  * ' + $lp.name + '  [' + $lp.port + '  MAC ' + $lp.mac + ']  ONLINE') -ForegroundColor Green } } else { Write-Host 'LAN Printers  : None detected on port 9100 (check Ethernet cable & same Wi-Fi/LAN)' -ForegroundColor Yellow }; Write-Host ('Default Route : ' + $st.printer + ' -> ' + $st.connectionType + ' ' + $st.port + ' (' + $(if($st.online){'ONLINE'}else{'OFFLINE'}) + ')') -ForegroundColor $(if($st.online){'Green'}else{'Yellow'}) } catch { Write-Host 'Bridge starting in background... Please wait 3 seconds and click Scan in Goldleaf Settings.' -ForegroundColor Yellow }"

echo.
echo Setup complete! Open Goldleaf -> Settings -> Printer -> Live Connected Printers to toggle your LAN/USB printer ON.
pause
