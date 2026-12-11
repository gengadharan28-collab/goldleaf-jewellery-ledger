const fs = require('fs');
const express = require('express');
const cors = require('cors');
const QRCode = require('qrcode');
const qrcodeTerminal = require('qrcode-terminal');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');

const PORT = Number(process.env.PORT || 3100);
const SECRET_TOKEN = String(process.env.WA_BRIDGE_TOKEN || '').trim();

function findBrowserExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

let ready = false;
let latestQr = '';
let meInfo = '';

const executablePath = findBrowserExecutable();
const client = new Client({
  authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
  puppeteer: Object.assign({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  }, executablePath ? { executablePath } : {})
});

client.on('qr', (qr) => {
  ready = false;
  latestQr = qr;
  console.log('\n=== Scan this QR in WhatsApp -> Linked Devices ===');
  qrcodeTerminal.generate(qr, { small: true });
  console.log(`Or open http://localhost:${PORT}/qr in your browser to scan.\n`);
});

client.on('ready', () => {
  ready = true;
  latestQr = '';
  meInfo = client.info?.wid?.user || '';
  console.log(`Goldleaf WhatsApp Zero-Click Bridge READY! Connected: +${meInfo}`);
});

client.on('disconnected', (reason) => {
  ready = false;
  console.log('WhatsApp disconnected:', reason);
});

client.initialize();

app.get('/status', (req, res) => {
  res.json({ ok: true, ready, phone: meInfo, needsQr: !ready && !!latestQr });
});

app.get('/qr', async (req, res) => {
  if (ready) {
    return res.send('<html><body style="font-family:system-ui;padding:32px;text-align:center;background:#f7f7f2"><h2>Goldleaf WhatsApp Bridge Connected</h2><p>WhatsApp number: +' + meInfo + '</p><p>0-Click sending is active!</p></body></html>');
  }
  if (!latestQr) {
    return res.send('<html><head><meta http-equiv="refresh" content="3"></head><body style="font-family:system-ui;padding:32px;text-align:center"><h3>Starting WhatsApp Web session...</h3><p>Refreshing automatically...</p></body></html>');
  }
  const img = await QRCode.toDataURL(latestQr, { width: 320, margin: 2 });
  res.send('<html><head><meta http-equiv="refresh" content="15"></head><body style="font-family:system-ui;padding:32px;text-align:center;background:#f7f7f2"><h2>Scan with WhatsApp &rarr; Linked Devices</h2><img src="' + img + '" alt="WhatsApp QR"/><p>Once scanned, this page updates automatically.</p></body></html>');
});

app.post('/send-whatsapp', async (req, res) => {
  try {
    if (SECRET_TOKEN && req.headers.authorization !== 'Bearer ' + SECRET_TOKEN) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
    if (!ready) {
      return res.status(503).json({ ok: false, error: 'WhatsApp session not ready. Scan QR at /qr first.' });
    }
    const raw = String(req.body.to || req.body.phone || '').replace(/\D+/g, '');
    if (!raw) return res.status(400).json({ ok: false, error: 'Missing phone number' });
    const intl = raw.length === 10 ? '91' + raw : raw;
    const chatId = intl + '@c.us';
    const message = String(req.body.message || '').trim();
    const documentUrl = String(req.body.documentUrl || '').trim();
    const filename = String(req.body.filename || '').trim();

    if (documentUrl) {
      try {
        const media = await MessageMedia.fromUrl(documentUrl, { unsafeMime: true });
        if (filename) media.filename = filename;
        await client.sendMessage(chatId, media, { caption: message });
        return res.json({ ok: true, to: intl, type: 'document' });
      } catch (_) {}
    }
    await client.sendMessage(chatId, message);
    res.json({ ok: true, to: intl, type: 'text' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err?.message || 'Send failed' });
  }
});

app.listen(PORT, () => {
  console.log(`Goldleaf WhatsApp Bridge listening on http://localhost:${PORT}/send-whatsapp`);
  console.log(`Status: http://localhost:${PORT}/status | QR: http://localhost:${PORT}/qr`);
});
