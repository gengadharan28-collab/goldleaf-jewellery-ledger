@echo off
title Goldleaf ERP — Free Zero-Click WhatsApp Bridge (Port 17656)
cd /d "%~dp0"
if not exist node_modules (
  echo Installing WhatsApp Bridge dependencies (first run only)...
  npm install
)
echo Starting Goldleaf WhatsApp Bridge... Scan QR once with WhatsApp!
node server.js
pause
