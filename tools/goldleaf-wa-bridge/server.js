/**
 * Goldleaf ERP — Free Local PC / VPS Zero-Click WhatsApp Bridge (Port 17656)
 * Scan WhatsApp QR once -> Goldleaf Web, Windows & Android send 100% automatically!
 */
const http = require('http');
const qrcode = require('qrcode-terminal');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');

const PORT = Number(process.env.PORT || 17656);
let sock = null;
let ready = false;

async function startWa() {
  const { state, saveCreds } = await useMultiFileAuthState('./wa_auth_session');
  sock = makeWASocket({ auth: state, printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      console.log('\n=== SCAN THIS QR IN WHATSAPP (Linked Devices) ===\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') {
      ready = true;
      console.log('\n[Goldleaf WA Bridge] CONNECTED & READY on http://127.0.0.1:' + PORT + '/send\n');
    } else if (connection === 'close') {
      ready = false;
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) setTimeout(startWa, 3000);
    }
  });
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(200); return res.end('ok'); }
  if (req.method === 'GET' && req.url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, ready, port: PORT }));
  }
  if (req.method === 'POST' && req.url === '/send') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      try {
        const { phone, text } = JSON.parse(body || '{}');
        const digits = String(phone || '').replace(/\D/g, '');
        if (!ready || !sock) throw new Error('WhatsApp not connected yet. Scan QR in terminal.');
        if (!digits || !text) throw new Error('phone and text are required.');
        const jid = digits + '@s.whatsapp.net';
        await sock.sendMessage(jid, { text: String(text) });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, delivered: true, to: digits }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
      }
    });
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('[Goldleaf WA Bridge] Starting on port ' + PORT + '...');
  startWa();
});
