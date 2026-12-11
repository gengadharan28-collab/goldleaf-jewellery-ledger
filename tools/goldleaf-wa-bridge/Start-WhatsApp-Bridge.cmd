@echo off
cd /d "%~dp0"
if not exist "node_modules" (
  echo Installing dependencies first time...
  call npm install
)
echo Starting Goldleaf WhatsApp Zero-Click Bridge...
echo Open http://localhost:3100/qr to scan your WhatsApp QR once.
node server.js
pause
