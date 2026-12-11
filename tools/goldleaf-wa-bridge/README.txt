Goldleaf WhatsApp Zero-Click Bridge (No Meta API Needed)
==========================================================

1. Install Node.js (https://nodejs.org) on one shop PC.
2. Double-click Start-WhatsApp-Bridge.cmd.
3. Open http://localhost:3100/qr and scan the QR code once with your shop WhatsApp
   (WhatsApp -> Linked Devices -> Link a Device).
4. For Mobile APK / 4G / remote devices, expose port 3100 over HTTPS using:
     cloudflared tunnel --url http://localhost:3100
   Then copy the HTTPS URL + /send-whatsapp, e.g.:
     https://xxxx.trycloudflare.com/send-whatsapp
5. Paste that URL in Goldleaf:
     Accounts -> WhatsApp Settings -> Custom Sender Webhook URL (waSenderUrl) -> Save.
6. Every Verify / Quotation / Bill / Payment tap on Android, iPhone, or Desktop now sends automatically with 0 clicks!
