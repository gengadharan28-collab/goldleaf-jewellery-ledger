// Goldleaf Universal Thermal Print Router & Multi-Device Cloud Print Station (v2.38.6)
// Supports Direct LAN/Ethernet Port 9100 (auto-discovery + raw ESC/POS), USB, Wi-Fi, Bluetooth,
// proven Supabase queries (zero RLS .select() traps), zero-stealing Online check,
// non-blocking instant handoff, and cross-tab single-print deduplication.
(function () {
  'use strict';
  const HELPER = 'http://127.0.0.1:17655';
  const THERMAL = new Set(['thermal-80', 'thermal-estimate-80', 'thermal-estimate-grid-80', 'thermal-58', 'thermal-estimate-58']);
  const DEVICE_STATION_KEY = 'gl_this_device_print_station';
  const CLAIMED_JOBS_KEY = 'gl_claimed_print_jobs_v1';
  let lastPrintAt = 0;

  let _btDevice = null;
  let _btChar = null;
  let _btFlowChar = null;
  let _btFlowNotifyActive = false;
  let _btFlowCreditSeen = false;
  let _btFlowStatusOnly = false;
  let _btFlowInFlight = 0;
  let _btFlowWaiters = [];
  const BT_LAST_BLE_KEY = 'goldleaf_bt_last_ble_v1';
  const BT_SERVICE_UUIDS = [
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '000018f0-0000-1000-8000-00805f9b34fb',
    '0000ff01-0000-1000-8000-00805f9b34fb',
    '0000fff0-0000-1000-8000-00805f9b34fb',
    '0000fee7-0000-1000-8000-00805f9b34fb',
    '0000ae30-0000-1000-8000-00805f9b34fb',
    '0000af30-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
    '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '49535343-fe7d-4ae5-8fa9-9fafd205e45a',
    '49535343-8841-43f4-a8d4-ecbe34729bb3',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
    'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
    '38eb4a80-c570-11e3-9507-0002a5d5c51b',
    '0000ff80-0000-1000-8000-00805f9b34fb',
    '000018f1-0000-1000-8000-00805f9b34fb',
    '0000ae00-0000-1000-8000-00805f9b34fb',
    '00001101-0000-1000-8000-00805f9b34fb'
  ];
  let _btReconnectingPromise = null;
  function loadSavedBleInfo() {
    try { return JSON.parse(localStorage.getItem(BT_LAST_BLE_KEY) || 'null') || null; } catch (_) { return null; }
  }
  function saveBleInfo(dev) {
    try {
      if (!dev) return;
      localStorage.setItem(BT_LAST_BLE_KEY, JSON.stringify({ id: String(dev.id || ''), name: String(dev.name || ''), updatedAt: Date.now() }));
    } catch (_) {}
  }

  function notify(message, opts) {
    if (typeof window.say === 'function') window.say(message, Object.assign({ category: 'print', icon: '🖨️' }, opts || {}));
  }
  function isMobileDevice() {
    return /Android|iPhone|iPad|iPod|Mobile|GoldleafAPK/i.test(navigator.userAgent || '');
  }
  function isSriRenugaShop(cfg) {
    const shopName = String(cfg?.shopName || (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_name : window.goldleafContext?.shop_name) || '').toLowerCase();
    return /sri\s*renug?a|renuka/i.test(shopName);
  }
  function getActiveShopScope() {
    return (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || 'default';
  }
  function getDeviceStationPref() {
    try {
      const scoped = localStorage.getItem(DEVICE_STATION_KEY + ':' + getActiveShopScope());
      if (scoped !== null) return scoped || 'auto';
      return localStorage.getItem(DEVICE_STATION_KEY) || 'auto';
    } catch (_) { return 'auto'; }
  }
  function setDeviceStationPref(val) {
    try { localStorage.setItem(DEVICE_STATION_KEY + ':' + getActiveShopScope(), val); } catch (_) {}
  }

  // Cross-tab deduplication so multiple open browser tabs on the same laptop NEVER print the same job.id twice
  function claimedJobsScopeKey() {
    return CLAIMED_JOBS_KEY + ':' + getActiveShopScope();
  }
  function hasClaimedJobLocally(jobId) {
    try {
      const map = JSON.parse(localStorage.getItem(claimedJobsScopeKey()) || '{}') || {};
      return !!map[jobId];
    } catch (_) { return false; }
  }
  function markJobClaimedLocally(jobId) {
    try {
      const now = Date.now();
      const map = JSON.parse(localStorage.getItem(claimedJobsScopeKey()) || '{}') || {};
      map[jobId] = now;
      // Prune entries older than 10 minutes
      for (const k of Object.keys(map)) {
        if (now - Number(map[k] || 0) > 600000) delete map[k];
      }
      localStorage.setItem(claimedJobsScopeKey(), JSON.stringify(map));
    } catch (_) {}
  }

  async function helperReady() {
    if (isMobileDevice()) return false;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 1800);
    try {
      const res = await fetch(HELPER + '/health', { cache: 'no-store', signal: ctl.signal });
      return res.ok;
    } catch (_) { return false; } finally { clearTimeout(timer); }
  }

  // ===== Native LAN / Wi-Fi (TCP 9100) bridge: Android APK v12+ and Windows App v12+ expose window.GoldleafLan =====
  let lastHelperHttpUp = false;
  function hasNativeLan() {
    try { return !!(window.GoldleafLan && typeof window.GoldleafLan.isSupported === 'function' && window.GoldleafLan.isSupported()); } catch (_) { return false; }
  }
  window._glNativeLanPending = window._glNativeLanPending || {};
  window.__glNativeLanCallback = function (cbId, payload) {
    const fn = window._glNativeLanPending[cbId];
    if (fn) { delete window._glNativeLanPending[cbId]; fn(payload); }
  };
  function nativeLanCall(method, args, timeoutMs) {
    return new Promise((resolve) => {
      const cbId = 'lan_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      const timer = setTimeout(() => { delete window._glNativeLanPending[cbId]; resolve({ ok: false, error: 'LAN bridge timed out.' }); }, timeoutMs || 9000);
      window._glNativeLanPending[cbId] = (p) => { clearTimeout(timer); resolve((p && typeof p === 'object') ? p : { ok: false, error: 'Invalid LAN reply' }); };
      try { window.GoldleafLan[method](...args, cbId); }
      catch (e) { clearTimeout(timer); delete window._glNativeLanPending[cbId]; resolve({ ok: false, error: String(e?.message || e) }); }
    });
  }
  function extractLanIpPort(nameOrPort, portStr) {
    const m = String(nameOrPort || '').match(/(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?/) || String(portStr || '').match(/(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{2,5}))?/);
    return m ? { ip: m[1], port: Number(m[2] || 9100) || 9100 } : null;
  }
  const nativeLanScan = (port) => nativeLanCall('scanSubnetAsync', [Number(port) || 9100], 12000);
  const nativeLanCheckOnce = (ip, port) => nativeLanCall('checkPortAsync', [ip, Number(port) || 9100], 3000);
  // Phones on busy / slow Wi-Fi often miss the first 650ms probe - retry up to 3x before calling a printer offline.
  const nativeLanCheck = async (ip, port, tries = 3) => { let r = null; for (let i = 0; i < tries; i++) { r = await nativeLanCheckOnce(ip, port); if (r && r.ok && r.online) return r; } return r; };
  const nativeLanPrintU8 = (ip, port, u8) => nativeLanCall('printRawBase64Async', [ip, Number(port) || 9100, u8ToBase64(u8)], 20000);
  const nativeLanTestSlip = (ip, port, shop) => nativeLanCall('printTestSlipAsync', [ip, Number(port) || 9100, shop || 'Goldleaf ERP'], 12000);
  async function nativeLanStatus(printerName, channelHint) {
    const t = extractLanIpPort(printerName, '');
    if (!t) return null;
    const r = await nativeLanCheck(t.ip, t.port);
    const on = !!(r && r.ok && r.online);
    return { helperUp: true, native: true, printer: printerName, found: true, isLan: true, lanIp: t.ip, lanPort: t.port, lanSupport: true, online: on, offline: !on, connectionType: channelHint === 'wifi' ? 'Wi-Fi' : 'LAN / Ethernet', port: t.ip + ':' + t.port, jobCount: 0, warning: '', version: 'native-12', legacyHelper: false };
  }
  function dataUrlToCanvas(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0); resolve(c); };
      img.onerror = () => reject(new Error('Could not decode print image'));
      img.src = dataUrl;
    });
  }

  function savedLanCandidates() {
    const out = new Map();
    const add = (name, port, ch) => {
      const t = extractLanIpPort(name, port);
      if (!t || out.has(t.ip + ':' + t.port)) return;
      out.set(t.ip + ':' + t.port, { name: String(name || ('LAN PRINTER (' + t.ip + ')')), ip: t.ip, port: t.port, channel: ch || '' });
    };
    try {
      const cfg = typeof pdfConfig === 'function' ? pdfConfig('retail') : {};
      const pref = getDevicePrinterPref() || {};
      Object.values(pref.sizeRoutes || {}).concat(Object.values(cfg.printerSizeRoutes || {})).forEach(r => r && add(r.printerName, r.port, r.channel));
      Object.keys(cfg.printerRoutes || {}).forEach(n => add(n, (cfg.printerRoutes[n] || {}).port, ''));
      add(cfg.thermalPrinterName, '', ''); add(cfg.a4PrinterName, '', ''); add(pref.printerName, pref.port, pref.channel);
    } catch (_) {}
    return [...out.values()];
  }
  async function nativeLanDiscover(scanLan) {
    const found = new Map();
    const put = (ip, port, name, online) => {
      const k = ip + ':' + port;
      const prev = found.get(k);
      if (prev && prev.online && !online) return;
      found.set(k, { name: name || ('LAN PRINTER (' + ip + (port !== 9100 ? ':' + port : '') + ')'), ip, lanIp: ip, lanPort: port, port: k, connectionType: 'LAN / Ethernet', online: !!online, isLan: true, jobCount: 0 });
    };
    // 1. Probe printers you already saved / connected by IP (fast, reliable)
    await Promise.all(savedLanCandidates().map(async c => {
      const r = await nativeLanCheck(c.ip, c.port);
      put(c.ip, c.port, c.name, !!(r && r.ok && r.online));
    }));
    if (!scanLan) return [...found.values()];
    // 2. Fast native subnet sweep
    const sc = await nativeLanScan(9100);
    (Array.isArray(sc && sc.printers) ? sc.printers : []).forEach(p => { const t = extractLanIpPort(p.name || p.port || p.ip, p.port); if (t) put(t.ip, t.port, [...found.values()].find(x => x.ip === t.ip)?.name || p.name, true); });
    // 3. If nothing is online yet (slow Wi-Fi), slower patient sweep with longer timeouts
    if (![...found.values()].some(p => p.online)) {
      const subs = (sc && Array.isArray(sc.subnets)) ? sc.subnets.slice(0, 2) : [];
      for (const pfx of subs) {
        const hosts = Array.from({ length: 254 }, (_, i) => pfx + '.' + (i + 1));
        let idx = 0;
        const worker = async () => {
          while (idx < hosts.length) {
            const ip = hosts[idx++];
            const r = await nativeLanCheck(ip, 9100, 1);
            if (r && r.ok && r.online) put(ip, 9100, '', true);
          }
        };
        await Promise.all(Array.from({ length: 24 }, worker));
      }
    }
    return [...found.values()];
  }
  async function helperPrinterStatus(printerName, fresh = false, channelHint = '') {
    const r = await helperPrinterStatusHttp(printerName, fresh, channelHint);
    lastHelperHttpUp = !!(r && r.helperUp && !r.native);
    if (!lastHelperHttpUp && hasNativeLan() && (channelHint === 'lan' || channelHint === 'wifi' || extractLanIpPort(printerName, ''))) {
      const n = await nativeLanStatus(printerName, channelHint);
      if (n) return n;
    }
    return r;
  }

  async function helperPrinterStatusHttp(printerName, fresh = false, channelHint = '') {
    if (isMobileDevice()) {
      return { helperUp: false, online: false, offline: true, isLan: false, lanSupport: false, connectionType: 'Mobile', port: '', jobCount: 0, warning: '', legacyHelper: false };
    }
    const target = String(printerName || '').trim();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), fresh ? 4500 : 3200);
    try {
      const url = HELPER + '/status?printer=' + encodeURIComponent(target) + (fresh ? '&fresh=1' : '') + (channelHint ? '&channel=' + encodeURIComponent(channelHint) : '');
      const res = await fetch(url, { cache: 'no-store', signal: ctl.signal });
      if (res.ok) {
        const d = await res.json().catch(() => null);
        if (d && d.ok !== false) {
          return {
            helperUp: true,
            printer: d.printer || target,
            found: d.found !== false,
            isLan: !!d.isLan,
            lanIp: d.lanIp || '',
            lanPort: Number(d.lanPort || 0) || 9100,
            lanSupport: !!d.lanSupport,
            online: !!d.online,
            offline: !d.online,
            connectionType: d.connectionType || 'Local',
            port: d.port || '',
            jobCount: Number(d.jobCount || 0),
            warning: d.warning || '',
            version: d.version || '2.36.0',
            legacyHelper: false
          };
        }
      }
      if (res.status === 404) {
        const up = await helperReady();
        return { helperUp: up, found: up, isLan: false, lanSupport: false, online: up, offline: !up, connectionType: 'Local (Citizen Helper)', port: '', jobCount: 0, warning: '', legacyHelper: true };
      }
      return { helperUp: false, online: false, offline: true, isLan: false, lanSupport: false, connectionType: 'None', port: '', jobCount: 0, warning: '', legacyHelper: false };
    } catch (_) {
      return { helperUp: false, online: false, offline: true, isLan: false, lanSupport: false, connectionType: 'None', port: '', jobCount: 0, warning: '', legacyHelper: false };
    } finally {
      clearTimeout(timer);
    }
  }

  async function listLocalPrinters(fresh = false, scanLan = true) {
    if (isMobileDevice() || !(await helperReady())) {
      if (hasNativeLan()) {
        const details = await nativeLanDiscover(scanLan);
        return { ok: true, version: 'native-12', lanSupport: true, native: true, details, printers: [] };
      }
      if (isMobileDevice()) return null;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), scanLan ? 9000 : 3000);
    try {
      const qs = '?scanLan=' + (scanLan ? '1' : '0') + (fresh ? '&fresh=1' : '');
      const res = await fetch(HELPER + '/printers' + qs, { cache: 'no-store', signal: ctl.signal });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return data && data.ok !== false ? data : null;
    } catch (_) { return null; } finally { clearTimeout(timer); }
  }

  async function scanLanPrinters() {
    if (hasNativeLan() && (isMobileDevice() || !(await helperReady()))) {
      const sc = await nativeLanScan(9100);
      return sc && sc.ok ? sc : { ok: false, error: (sc && sc.error) || 'LAN scan failed.', printers: [] };
    }
    if (isMobileDevice()) return { ok: false, error: 'LAN scan needs the Goldleaf Android App v12 or the Windows App.', printers: [] };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6500);
    try {
      const res = await fetch(HELPER + '/lan-scan', { cache: 'no-store', signal: ctl.signal });
      if (res.status === 404) {
        return { ok: false, needsUpdate: true, error: 'Installed Print Helper is older (< v2.36.0) and does not support LAN Port 9100 scan yet. Re-run the v2.36.0 Helper installer.', printers: [] };
      }
      if (!res.ok) return { ok: false, error: 'LAN scan failed (HTTP ' + res.status + ').', printers: [] };
      const data = await res.json().catch(() => null);
      return data && data.ok !== false ? data : { ok: false, error: 'Invalid LAN scan response', printers: [] };
    } catch (e) {
      return { ok: false, error: 'Local Print Helper not reachable on 127.0.0.1:17655.', printers: [] };
    } finally { clearTimeout(timer); }
  }

  async function testLanPrinter(printer, lanIp, lanPort = 9100, shopName = '') {
    if (hasNativeLan() && (isMobileDevice() || !(await helperReady()))) {
      const t = extractLanIpPort(printer, '') || (lanIp ? { ip: lanIp, port: Number(lanPort) || 9100 } : null);
      if (!t) return { ok: false, error: 'Enter a LAN printer IP first.' };
      const r = await nativeLanTestSlip(t.ip, t.port, shopName);
      return r && r.ok ? Object.assign({ message: 'LAN test slip printed on ' + t.ip + ':' + t.port }, r) : { ok: false, error: (r && (r.error || r.message)) || 'LAN test print failed' };
    }
    if (isMobileDevice()) return { ok: false, error: 'LAN test print needs the Goldleaf Android App v12.' };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const res = await fetch(HELPER + '/lan-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: ctl.signal,
        body: JSON.stringify({ printer: printer || '', lanIp: lanIp || '', lanPort: Number(lanPort || 9100) || 9100, shopName: shopName || '' })
      });
      if (res.status === 404) return { ok: false, needsUpdate: true, error: 'Update your PC Print Helper to v2.36.0 for Direct LAN Port 9100 test printing.' };
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) return { ok: false, error: data.error || 'LAN test print failed' };
      return data;
    } catch (e) {
      return { ok: false, error: String(e?.message || e) };
    } finally { clearTimeout(timer); }
  }

  async function clearLocalSpooler() {
    if (isMobileDevice()) return { ok: false, cleared: 0 };
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 3000);
    try {
      const res = await fetch(HELPER + '/clear-spooler', { method: 'POST', cache: 'no-store', signal: ctl.signal });
      if (!res.ok) return { ok: false, cleared: 0 };
      const data = await res.json().catch(() => ({}));
      return { ok: !!data.ok, cleared: Number(data.cleared || 0) };
    } catch (_) { return { ok: false, cleared: 0 }; } finally { clearTimeout(timer); }
  }

  function resolveDocCategory(model, template) {
    const k = String(model?.kind || '').toLowerCase();
    const title = String(model?.title || '').toUpperCase();
    if (k === 'estimate' || title.includes('ESTIMAT') || title.includes('QUOTATION') || String(template || '').includes('estimate')) return 'estimate';
    if (title.includes('CHIT')) return 'chit';
    if (k === 'order' || k === 'repair' || title.includes('ORDER') || title.includes('REPAIR')) return 'order';
    return 'sales';
  }
  function resolveThermalSettings(cfg, mode, template, model) {
    const isRenuga = isSriRenugaShop(cfg);
    const tplStr = String(template || '');
    const explicit58 = tplStr === 'thermal-58' || tplStr === 'thermal-estimate-58';
    const explicit80 = tplStr === 'thermal-80' || tplStr === 'thermal-estimate-80' || tplStr === 'thermal-estimate-grid-80';
    const widthMm = explicit58 ? 58 : (explicit80 ? 80 : (cfg?.thermalSize === '2inch' ? 58 : 80));
    const defaultPrinter = isRenuga ? 'CITIZEN CT-D150' : '';
    let printerName = String(cfg?.thermalPrinterName || defaultPrinter || '').trim() || (isRenuga ? 'CITIZEN CT-D150' : '');
    // Respect Admin's per-printer Online Toggle & Document Assignment (printerRoutes) — NEVER route 80mm receipts to a Tag/A4 printer!
    const routes = cfg?.printerRoutes;
    if (routes && typeof routes === 'object') {
      const docCat = resolveDocCategory(model, template);
      const assigned = Object.entries(routes).find(([pName, r]) =>
        r && r.enabled && r.size !== 'Tag' && r.size !== 'A4' &&
        !/seznik|ld08|detong|niimbot|phomemo/i.test(String(pName || '')) &&
        Array.isArray(r.docs) && r.docs.includes(docCat)
      );
      if (assigned && assigned[0]) printerName = assigned[0];
    }
    const driverProfile = cfg?.thermalDriverProfile || (isRenuga ? 'citizen-ctd150' : 'auto');
    const printMode = cfg?.thermalPrintMode || (isRenuga ? 'helper' : 'auto');
    return { widthMm, printerName, driverProfile, printMode, isLegacySriRenuka: isRenuga };
  }

  async function ensureRasterizer() {
    if (window.html2canvas) return true;
    await new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-goldleaf-html2canvas]');
      if (existing) { existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return; }
      const s = document.createElement('script');
      s.src = './html2canvas.min.js?v=1.4.1';
      s.dataset.goldleafHtml2canvas = '1';
      s.onload = resolve; s.onerror = reject; document.head.appendChild(s);
    }).catch(() => null);
    return !!window.html2canvas;
  }

  function darknessToThreshold(darkness, baseDefault = 185) {
    const d = Math.max(1, Math.min(15, Math.round(Number(darkness ?? 10) || 10)));
    if (d === 10) return baseDefault;
    return Math.max(115, Math.min(238, Math.round(baseDefault + (d - 10) * 9)));
  }

  function sharpenThermalEstimate(canvas, darkness = 10) {
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    const w = canvas.width, h = canvas.height;
    const image = context.getImageData(0, 0, w, h);
    const pixels = image.data;
    // +1 point darker crisp threshold (165 at default darkness 10) matching semi-bold 600 Modal View 1:1 without ink bleed!
    const thresh = darknessToThreshold(darkness, 165);
    for (let i = 0; i < pixels.length; i += 4) {
      const luminance = (299 * pixels[i] + 587 * pixels[i + 1] + 114 * pixels[i + 2]) / 1000;
      const val = luminance < thresh ? 0 : 255;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = val;
      pixels[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function renderReceiptCanvas(model, mode, template, widthMm = 80) {
    if (!(await ensureRasterizer())) throw new Error('Receipt renderer unavailable');
    const rawCfg = pdfConfig(mode);
    const is58 = widthMm === 58 || String(template || '').includes('58');
    const sharpEstimate = mode === 'retail' && (model?.kind === 'estimate' || String(model?.title || '').toUpperCase().includes('ESTIMAT') || String(model?.title || '').toUpperCase().includes('QUOTATION') || String(template || '').startsWith('thermal-estimate-'));
    // Locked Option A Quotation/Estimation format: ALWAYS match 👁️ Eye Icon Modal View & Format Designer 1:1 across USB, Bluetooth, LAN & Cloud Print!
    const effTemplate = sharpEstimate ? (is58 ? 'thermal-estimate-58' : 'thermal-estimate-80') : template;
    const cfg = sharpEstimate ? Object.assign({}, rawCfg, { estimateTemplate: effTemplate }) : rawCfg;
    const activeEstPreset = (typeof window.glGetEst80SizePreset === 'function') ? window.glGetEst80SizePreset(cfg) : null;
    const isModalOptD = !!(sharpEstimate && activeEstPreset?.isModalView);
    const billDark = Math.max(1, Math.min(15, Math.round(Number(cfg?.billDesign?.printDarkness ?? 10) || 10)));
    // Locked Option A/B/C/D Estimation ALWAYS renders at exact 1:1 proportions -> 560 dots (70.0mm centered symmetrically in 576-dot head!)
    const fontScale = sharpEstimate ? 1 : (Math.max(75, Math.min(125, Number(cfg?.billDesign?.fontScale) || 100)) / 100);
    // Crisp Modal View Option D uses 0.16px / weight 400; Options A/B/C use +1 darker stroke & weight 600
    const thermalStrokePx = isModalOptD ? '0.16px' : (billDark <= 6 ? '0.10px' : (billDark <= 10 ? (0.15 + (billDark - 6) * 0.025).toFixed(2) + 'px' : (0.25 + (billDark - 10) * 0.065).toFixed(2) + 'px'));
    const thermalExtraWt = isModalOptD ? 'font-weight:400!important;' : (billDark >= 13 ? 'font-weight:700!important;' : 'font-weight:600!important;');
    // Exact 1:1 203-DPI print-head dot width: 560 dots (70.0mm symmetrically centered inside 576-dot 72mm head) / 384 dots (48.0mm on 58mm roll).
    // cssW=344px gives generous breathing room for +1px larger 14px 6-column grid (GROSS|LESS|NET|WST|RATE|MC) with ZERO overlap!
    const targetDots = is58 ? 384 : 560;
    const cssW = sharpEstimate ? (is58 ? 248 : 344) : (is58 ? 192 : 280);
    const renderScale = targetDots / cssW;
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + cssW + 'px;height:10px;border:0;visibility:hidden;pointer-events:none;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"><style>'
      + 'html{margin:0!important;padding:0!important;width:' + cssW + 'px!important;background:#fff!important;-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important;}'
      + 'body{margin:0!important;padding:0!important;width:' + cssW + 'px!important;box-sizing:border-box!important;background:#fff!important;color:#000!important;overflow:hidden!important;-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important;}'
      + PDF_DOCUMENT_CSS
      + (!sharpEstimate && typeof window.glBuildBillFormatCssString === 'function' ? window.glBuildBillFormatCssString(cfg?.billDesign || {}) : '')
      + '.gl-pdf.gl-pdf-thermal,.gl-pdf.pdf-thermal-estimate-80,.gl-pdf.pdf-thermal-estimate-58,.gl-pdf-thermal,.pdf-thermal-estimate-grid-80,.pdf-thermal-estimate-80,.pdf-thermal-estimate-58{display:block!important;position:relative!important;margin:0!important;width:' + cssW + 'px!important;max-width:' + cssW + 'px!important;height:auto!important;padding:0!important;border:' + (sharpEstimate ? '0' : '1.5px solid #000') + '!important;box-sizing:border-box!important;box-shadow:none!important;background:#fff!important;color:#000!important;overflow:hidden!important;}'
      + '.pdf-thermal-ticket,.pdf-thermal-80,.pdf-thermal-58{display:block!important;position:relative!important;margin:0!important;width:100%!important;max-width:100%!important;height:auto!important;padding:0!important;border:0!important;box-sizing:border-box!important;box-shadow:none!important;background:#fff!important;color:#000!important;overflow:hidden!important;}'
      + '.gl-pdf,.gl-pdf *{color:#000!important;-webkit-text-fill-color:#000!important;-webkit-text-stroke:' + thermalStrokePx + ' #000!important;' + thermalExtraWt + 'text-shadow:none!important;text-rendering:geometricPrecision!important}'
      + '.thermal-row,.thermal-item-main{gap:4px!important;align-items:baseline!important}'
      + '.thermal-row .thermal-right,.thermal-item-main .thermal-right,.thermal-item-amt-bottom .thermal-right{white-space:nowrap!important;flex-shrink:0!important}'
      + '.thermal-divider.is-single{border-top:1.3px dashed #000!important;height:0!important;margin:4px 0!important}'
      + '.thermal-divider.is-double{border-top:3.5px double #000!important;height:0!important;margin:5px 0!important}'
      + '.thermal-item-cols{border-top:1.3px dashed #000!important;border-bottom:1.3px dashed #000!important}'
      + '.thermal-items-head{border-bottom:1.3px solid #000!important}'
      + '.thermal-total-highlight,.grid80-top,.grid80-product-total,.grid80-summary-row.grid80-highlight,.est-plain-head,.est-plain-highlight{border-top-width:1.3px!important;border-bottom-width:1.3px!important;border-color:#000!important}'
      + '.grid80-meta,.grid80-plain-item,.grid80-sec-label,.est-plain-item,.est-plain-section{border-color:#000!important;border-width:1.3px!important}'
      + (sharpEstimate
        ? '.gl-pdf,.gl-pdf *,.gl-pdf b,.gl-pdf strong,.gl-pdf th,.gl-pdf td,.gl-pdf h1,.gl-pdf h2,.gl-pdf h3,.gl-pdf small,.gl-pdf span,.thermal-doc-title,.thermal-items-head,.thermal-item-main,.thermal-col-lbl,.thermal-col-val,.thermal-col-sub,.thermal-item-amt-bottom,.thermal-row,.thermal-rate-row,.thermal-bold,.thermal-total-highlight,.thermal-footer-text{font-family:Consolas,"Lucida Console",ui-monospace,SFMono-Regular,Menlo,monospace!important;font-variant-numeric:tabular-nums!important;color:#000!important;-webkit-text-fill-color:#000!important;font-weight:' + (isModalOptD ? '400' : (billDark >= 13 ? '700' : '600')) + '!important;-webkit-text-stroke:' + thermalStrokePx + ' #000!important;text-shadow:none!important;text-rendering:geometricPrecision!important;background-color:transparent!important}.gl-pdf{background-color:#fff!important}'
          + (typeof window.glBuildEst80PresetCss === 'function' ? window.glBuildEst80PresetCss(cfg?.estSizePreset || cfg?.billDesign?.estSizePreset || 'plus2', is58) : '')
        : '.gl-pdf b,.gl-pdf strong,.thermal-title,.thermal-doc-title,.thermal-bold,.thermal-total-highlight{font-weight:700!important;-webkit-text-stroke:' + thermalStrokePx + ' #000!important}')
      + '</style></head><body>' + pdfDocument(model, cfg, effTemplate) + '</body></html>');
    doc.close();
    try {
      await Promise.race([doc.fonts?.ready || Promise.resolve(), sleep(1200)]);
      await Promise.race([
        Promise.all(Array.from(doc.images || []).map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = img.onerror = r; }))),
        sleep(1200)
      ]);
      const receipt = doc.querySelector('.pdf-thermal-estimate-grid-80,.pdf-thermal-ticket,.gl-pdf-thermal,.gl-pdf') || doc.body;
      const receiptHeight = Math.max(receipt.getBoundingClientRect().height, receipt.scrollHeight);
      frame.style.height = Math.ceil(receiptHeight + 2) + 'px';
      let canvas = await window.html2canvas(doc.body, { scale: renderScale, useCORS: true, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0, logging: false, width: cssW, height: Math.ceil(receiptHeight + 2) });
      // Guarantee exact 544px (80mm) or 368px (58mm) native 203-DPI dot width before 1-bit sharpening
      if (canvas.width !== targetDots) {
        const exactH = Math.max(1, Math.round(canvas.height * (targetDots / Math.max(1, canvas.width))));
        const exact = document.createElement('canvas');
        exact.width = targetDots;
        exact.height = exactH;
        const ectx = exact.getContext('2d');
        ectx.fillStyle = '#ffffff';
        ectx.fillRect(0, 0, targetDots, exactH);
        ectx.imageSmoothingEnabled = true;
        ectx.imageSmoothingQuality = 'high';
        ectx.drawImage(canvas, 0, 0, targetDots, exactH);
        canvas = exact;
      }
      sharpenThermalEstimate(canvas, billDark);
      return canvas;
    } finally {
      frame.remove();
    }
  }

  async function renderReceipt(model, mode, template, widthMm = 80) {
    const canvas = await renderReceiptCanvas(model, mode, template, widthMm);
    return canvas.toDataURL('image/png');
  }

  window._glNativeBtPending = window._glNativeBtPending || {};
  window.__glNativeBtCallback = function (cbId, ok, msg) {
    const fn = window._glNativeBtPending && window._glNativeBtPending[cbId];
    if (fn) {
      delete window._glNativeBtPending[cbId];
      fn({ ok: !!ok, message: String(msg || '') });
    }
  };
  function u8ToBase64(u8) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < u8.length; i += chunk) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + chunk, u8.length)));
    }
    return btoa(bin);
  }
  function hasNativeAndroidBt() {
    return !!(window.GoldleafBluetooth && typeof window.GoldleafBluetooth.listDevicesJson === 'function');
  }
  function listNativeAndroidBtDevices() {
    if (!hasNativeAndroidBt()) return { ok: false, error: 'NO_BRIDGE', devices: [] };
    try {
      const raw = window.GoldleafBluetooth.listDevicesJson();
      const parsed = JSON.parse(raw || '{}');
      return { ok: !!parsed.ok, error: parsed.error || '', devices: Array.isArray(parsed.devices) ? parsed.devices : [] };
    } catch (e) {
      return { ok: false, error: String(e?.message || e), devices: [] };
    }
  }
  function printRawNativeAndroidBt(macAddress, u8) {
    return new Promise((resolve) => {
      if (!hasNativeAndroidBt()) { resolve({ ok: false, error: 'Android App v5 required for native Classic Bluetooth.' }); return; }
      const cbId = 'bt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      window._glNativeBtPending[cbId] = (r) => resolve({ ok: !!r.ok, error: r.ok ? '' : (r.message || 'Bluetooth print failed'), message: r.message || '' });
      try {
        window.GoldleafBluetooth.printBase64(String(macAddress || ''), u8ToBase64(u8), cbId);
      } catch (e) {
        delete window._glNativeBtPending[cbId];
        resolve({ ok: false, error: String(e?.message || e) });
      }
    });
  }
  async function printRawWindowsBtCom(comPort, u8) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 14000);
    try {
      const res = await fetch(HELPER + '/bt-print', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: ctl.signal,
        body: JSON.stringify({ port: String(comPort || ''), rawBase64: u8ToBase64(u8) })
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.ok === false) return { ok: false, error: j.error || 'Bluetooth COM print failed.' };
      return { ok: true, message: 'Printed via Bluetooth COM (' + comPort + ')' };
    } catch (e) {
      return { ok: false, error: String(e?.message || e) };
    } finally {
      clearTimeout(timer);
    }
  }
  const TAG_LABEL_PRESETS = [
    { id: '25x15_2up_qr_jewel', label: '⭐ 25×15 mm · 2/Row (58mm · Left QR + Tag/GW/NW/HUID)', w: 25, h: 15, layout: 'standard', columns: 2, colGap: 0.2, rollW: 58, rotateEachTag90: false, fit100: true, codeType: 'qr', codePos: 'left', tagCodePos: 'above-product', headerStyle: 'none', boldAll: true, fontFamily: 'Arial, Helvetica, sans-serif', fields: { shopName: false, tagCode: true, product: false, metalPurity: false, grossWeight: true, netWeight: true, lessWeight: false, wastage: false, makingCharge: false, size: false, pieces: false, huid: true, rate: false, totalAmount: false, tagDate: false, location: false, model: false } },
    { id: '50x25', label: '50 × 25 mm · Single (1/row · 58mm roll)', w: 50, h: 25, layout: 'standard', columns: 1, colGap: 2, rollW: 58, rotateEachTag90: false },
    { id: '50x25_2up_58', label: '50×25 mm · 2 Tags ↻90° (2/row · 58mm)', w: 50, h: 25, layout: 'standard', columns: 2, colGap: 0.2, rollW: 58, rotateEachTag90: true },
    { id: '25x50_2up', label: '25×50 mm · 2 Tags Vertical (2/row · 58mm)', w: 25, h: 50, layout: 'standard', columns: 2, colGap: 0.2, rollW: 58, rotateEachTag90: false },
    { id: '25x50', label: '25 × 50 mm · Vertical Single (1/row · 58mm roll)', w: 25, h: 50, layout: 'standard', columns: 1, colGap: 2, rollW: 58, rotateEachTag90: false },
    { id: '25x12_5', label: '25 × 12.5 mm · Jewellery Mini Single (1/row · 58mm)', w: 25, h: 12.5, layout: 'standard', columns: 1, colGap: 2, rollW: 58, rotateEachTag90: false },
    { id: '12_5x25', label: '12.5 × 25 mm · Jewellery Mini Vertical (1/row · 58mm)', w: 12.5, h: 25, layout: 'standard', columns: 1, colGap: 2, rollW: 58, rotateEachTag90: false },
    { id: '25x12_5_2up', label: '25 × 12.5 mm · Mini Side-by-Side (2/row · 58mm)', w: 25, h: 12.5, layout: 'standard', columns: 2, colGap: 0.2, rollW: 58, rotateEachTag90: false },
    { id: '12_5x25_2up', label: '12.5 × 25 mm · Vertical Mini Double (2/row · 58mm)', w: 12.5, h: 25, layout: 'standard', columns: 2, colGap: 2, rollW: 58, rotateEachTag90: false },
    { id: '25x15_2up', label: '25 × 15 mm · Double Side-by-Side (2/row · 58mm roll)', w: 25, h: 15, layout: 'standard', columns: 2, colGap: 0.2, rollW: 58 },
    { id: '22x12_2up', label: '22 × 12 mm · Double Side-by-Side (2/row · 58mm roll)', w: 22, h: 12, layout: 'standard', columns: 2, colGap: 2, rollW: 58 },
    { id: '35x20_2up', label: '35 × 20 mm · Double Side-by-Side (2/row · 80mm roll)', w: 35, h: 20, layout: 'standard', columns: 2, colGap: 2, rollW: 80 },
    { id: '38x25_2up', label: '38 × 25 mm · Double Side-by-Side (2/row · 80mm roll)', w: 38, h: 25, layout: 'standard', columns: 2, colGap: 2, rollW: 80 },
    { id: '40x25_2up', label: '40 × 25 mm · Double Side-by-Side (2/row · 104mm roll)', w: 40, h: 25, layout: 'standard', columns: 2, colGap: 2, rollW: 104 },
    { id: '50x25_2up', label: '50 × 25 mm · Double Side-by-Side (2/row · 104mm roll)', w: 50, h: 25, layout: 'standard', columns: 2, colGap: 2, rollW: 104 },
    { id: '81x12', label: '81 × 12 mm · Jewellery Rat-Tail / Butterfly Fold (Std)', w: 81, h: 12, layout: 'dumbbell', columns: 1, colGap: 2, rollW: 80 },
    { id: '100x12', label: '100 × 12 mm · Long Jewellery Rat-Tail (HUID + QR)', w: 100, h: 12, layout: 'dumbbell', columns: 1, colGap: 2, rollW: 104 },
    { id: '100x15', label: '100 × 15 mm · Wide Jewellery Rat-Tail (Bangles/Chains)', w: 100, h: 15, layout: 'dumbbell', columns: 1, colGap: 2, rollW: 104 },
    { id: '92x15', label: '92 × 15 mm · Heavy Dumbbell Folding Tag (Multi-Line)', w: 92, h: 15, layout: 'dumbbell', columns: 1, colGap: 2, rollW: 104 },
    { id: '72x10', label: '72 × 10 mm · Slim Chain / Ring Tail Folding Tag', w: 72, h: 10, layout: 'dumbbell', columns: 1, colGap: 2, rollW: 80 },
    { id: '70x15', label: '70 × 15 mm · Jewellery Dumbbell Folding (1/row)', w: 70, h: 15, layout: 'dumbbell', columns: 1, colGap: 2, rollW: 80 },
    { id: '55x12', label: '55 × 12 mm · Mini Ring / Stud / Nose-Pin Tail Fold', w: 55, h: 12, layout: 'dumbbell', columns: 1, colGap: 2, rollW: 58 },
    { id: '55x12_2up', label: '55 × 12 mm · Ring Tail Side-by-Side (2/row)', w: 55, h: 12, layout: 'dumbbell', columns: 2, colGap: 2, rollW: 104 },
    { id: '81x12_2up', label: '81 × 12 mm · Rat-Tail Side-by-Side (2/row)', w: 81, h: 12, layout: 'dumbbell', columns: 2, colGap: 2, rollW: 104 },
    { id: '38x25', label: '38 × 25 mm · Compact Single (1/row)', w: 38, h: 25, layout: 'standard', columns: 1, colGap: 2, rollW: 58 },
    { id: '40x30', label: '40 × 30 mm · Square Barcode (1/row)', w: 40, h: 30, layout: 'standard', columns: 1, colGap: 2, rollW: 58 },
    { id: '40x25', label: '40 × 25 mm · Mini Single (1/row)', w: 40, h: 25, layout: 'standard', columns: 1, colGap: 2, rollW: 58 },
    { id: '40x20', label: '40 × 20 mm · Slim Sticker (1/row)', w: 40, h: 20, layout: 'standard', columns: 1, colGap: 2, rollW: 58 },
    { id: '50x30', label: '50 × 30 mm · Detail Tag (1/row)', w: 50, h: 30, layout: 'standard', columns: 1, colGap: 2, rollW: 58 },
    { id: '58x40', label: '58 × 40 mm · 2-Inch Large (1/row)', w: 58, h: 40, layout: 'standard', columns: 1, colGap: 2, rollW: 58 },
    { id: '80x30', label: '80 × 30 mm · 3-Inch Wide (1/row)', w: 80, h: 30, layout: 'standard', columns: 1, colGap: 2, rollW: 80 }
  ];
  const TAG_FIELD_DEFS = [
    { key: 'shopName', label: 'Shop Name', def: true },
    { key: 'tagCode', label: 'Tag / Barcode No', def: true },
    { key: 'product', label: 'Product / Print Name', def: true },
    { key: 'metalPurity', label: 'Metal & Purity (916)', def: true },
    { key: 'grossWeight', label: 'Gross Weight (GW)', def: true },
    { key: 'netWeight', label: 'Net Weight (NW)', def: true },
    { key: 'lessWeight', label: 'Less / Stone Wt (LW)', def: false },
    { key: 'wastage', label: 'Wastage / VA', def: false },
    { key: 'makingCharge', label: 'Making Charge (MC)', def: false },
    { key: 'size', label: 'Size (Sz)', def: true },
    { key: 'pieces', label: 'Pieces / Qty', def: false },
    { key: 'huid', label: 'HUID Code', def: true },
    { key: 'rate', label: 'Metal Rate (/g)', def: false },
    { key: 'totalAmount', label: 'Total Amount / MRP', def: false },
    { key: 'tagDate', label: 'Tag Date', def: false },
    { key: 'location', label: 'Counter / Tray / Loc', def: false },
    { key: 'model', label: 'Model / Reference', def: false },
    { key: 'stoneCharge', label: 'Stone / Diamond Chg', def: false },
    { key: 'otherCharges', label: 'Other Charges', def: false },
    { key: 'valueAdded', label: 'Value Added (VA ₹)', def: false }
  ];
  function defaultTagLabelConfig() {
    const fields = {};
    TAG_FIELD_DEFS.forEach(f => { fields[f.key] = !!f.def; });
    return {
      preset: '50x25',
      rollWidthMm: 58,
      headWidthMm: 0,
      widthMm: 50,
      heightMm: 25,
      columns: 1,
      columnGapMm: 2,
      rotateEachTag90: false,
      marginLeftMm: 0,
      marginRightMm: 0,
      marginTopMm: 0,
      marginBottomMm: 0,
      singleTagFillRow: false,
      copiesPerTag: 1,
      startColOffset: 0,
      lockToPrinter: false,
      lockedPrinterName: '',
      lockedPrinterChannel: '',
      lockedPrinterPort: '',
      layout: 'auto',
      protocol: 'auto',
      dpi: 203,
      printSpeed: 3,
      postPrintMode: 'tear',
      feedDirection: 1,
      mirrorPrint: false,
      qrEcc: 'M',
      qrThickness: 0,
      qrStyle: 'square',
      barcodeType: 'code128',
      mediaType: 'gap',
      gapMm: 2,
      darkness: 10,
      rotation: 0,
      offsetXMm: 0,
      offsetYMm: 0,
      codeType: 'qr',
      codePos: 'left',
      codeScale: 100,
      barcodeAlign: 'center',
      barcodePos: 'bottom',
      tagCodePos: 'header',
      freeLayout: false,
      fit100: false,
      alignOnRoll: 'left',
      elementLayout: {},
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontScale: 100,
      headerFontScale: 100,
      totalFontScale: 115,
      contentScale: 100,
      lineSpacing: 1.15,
      boldAll: false,
      italic: false,
      uppercase: false,
      wrapText: false,
      textAlign: 'left',
      borderStyle: 'none',
      headerStyle: 'line',
      topLine: false,
      bottomLine: false,
      showCodeDivider: false,
      rowDividers: false,
      prefixGw: 'GW:',
      prefixNw: 'NW:',
      prefixHuid: 'HUID:',
      prefixSize: 'Sz:',
      shopShortName: '',
      footerText: '',
      respectProductPrintFlags: true,
      fields
    };
  }
  const TAG_FONT_FAMILIES = [
    { id: 'Arial, Helvetica, sans-serif', label: 'Arial (Thermal Sans · Universal Tag)' },
    { id: '"Arial Narrow", "Bahnschrift Condensed", Arial, sans-serif', label: 'Arial Narrow (Barcode Condensed)' },
    { id: 'Tahoma, "Segoe UI", sans-serif', label: 'Tahoma (Compact Tag Sans · 203-DPI)' },
    { id: 'Consolas, "Lucida Console", monospace', label: 'Consolas (Thermal Mono A · Weights)' },
    { id: '"Lucida Console", Consolas, monospace', label: 'Lucida Console (Thermal Mono B)' },
    { id: '"Segoe UI", Arial, sans-serif', label: 'Segoe UI (Clean Modern · Seznik)' },
    { id: '"Bahnschrift", "Calibri", Arial, sans-serif', label: 'Bahnschrift (DIN Barcode Sans)' },
    { id: 'Verdana, Geneva, sans-serif', label: 'Verdana (Wide Clear · High-Legibility)' }
  ];
  function sanitizeTagLabelConfig(raw, fallbackDev) {
    const base = defaultTagLabelConfig();
    const src = (raw && typeof raw === 'object') ? raw : {};
    const dev = (fallbackDev && typeof fallbackDev === 'object') ? fallbackDev : {};
    const preset = String(src.preset || dev.tagSizePreset || base.preset);
    const pObj = TAG_LABEL_PRESETS.find(x => x.id === preset);
    const wMm = Math.max(10, Math.min(100, Number(src.widthMm ?? (pObj ? pObj.w : dev.tagWidthMm)) || base.widthMm));
    const hMm = Math.max(10, Math.min(100, Number(src.heightMm ?? (pObj ? pObj.h : dev.tagHeightMm)) || base.heightMm));
    const validProtos = ['auto', 'detong', 'tspl', 'escpos-label', 'cpcl', 'zpl', 'escpos'];
    const rawProto = String(src.protocol || dev.btProtocol || 'auto').toLowerCase();
    const fields = Object.assign({}, base.fields);
    if (src.fields && typeof src.fields === 'object') {
      TAG_FIELD_DEFS.forEach(f => {
        if (src.fields[f.key] !== undefined) fields[f.key] = !!src.fields[f.key];
      });
    }
    const cols = [1, 2, 3].includes(Number(src.columns)) ? Number(src.columns) : (pObj && [1, 2, 3].includes(pObj.columns) ? pObj.columns : 1);
    const colGapMm = Math.max(0, Math.min(15, Number(src.columnGapMm ?? (pObj ? pObj.colGap : 2)) || 0));
    const marginLeftMm = Math.max(0, Math.min(20, Number(src.marginLeftMm ?? 0) || 0));
    const marginRightMm = Math.max(0, Math.min(20, Number(src.marginRightMm ?? 0) || 0));
    const marginTopMm = Math.max(0, Math.min(15, Number(src.marginTopMm ?? 0) || 0));
    const marginBottomMm = Math.max(0, Math.min(15, Number(src.marginBottomMm ?? 0) || 0));
    const rollWidthMm = Math.max(20, Math.min(110, Number(src.rollWidthMm ?? 58) || 58));
    const rawHeadW = Number(src.headWidthMm || 0);
    const headWidthMm = (rawHeadW >= 32 && rawHeadW <= 110) ? Math.round(rawHeadW) : 0;
    return {
      preset,
      rollWidthMm,
      headWidthMm,
      widthMm: wMm,
      heightMm: hMm,
      columns: cols,
      columnGapMm: colGapMm,
      rotateEachTag90: cols > 1 ? !!(src.rotateEachTag90 ?? (pObj ? pObj.rotateEachTag90 : false)) : false,
      marginLeftMm,
      marginRightMm,
      marginTopMm,
      marginBottomMm,
      singleTagFillRow: !!src.singleTagFillRow,
      copiesPerTag: Math.max(1, Math.min(10, Math.round(Number(src.copiesPerTag ?? 1) || 1))),
      startColOffset: Math.max(0, Math.min(2, Math.round(Number(src.startColOffset ?? 0) || 0))),
      lockToPrinter: !!src.lockToPrinter,
      lockedPrinterName: String(src.lockedPrinterName || '').slice(0, 120),
      lockedPrinterChannel: ['bluetooth', 'usb', 'lan', 'wifi', ''].includes(String(src.lockedPrinterChannel || '')) ? String(src.lockedPrinterChannel || '') : '',
      lockedPrinterPort: String(src.lockedPrinterPort || '').slice(0, 60),
      layout: ['auto', 'standard', 'dumbbell'].includes(src.layout) ? src.layout : 'auto',
      protocol: validProtos.includes(rawProto) ? rawProto : 'auto',
      dpi: Number(src.dpi) === 300 ? 300 : 203,
      printSpeed: Math.max(1, Math.min(6, Math.round(Number(src.printSpeed ?? 3) || 3))),
      postPrintMode: ['tear', 'peel', 'cut'].includes(src.postPrintMode) ? src.postPrintMode : 'tear',
      feedDirection: Number(src.feedDirection) === 0 ? 0 : 1,
      mirrorPrint: !!src.mirrorPrint,
      qrEcc: ['L', 'M', 'H'].includes(String(src.qrEcc || '').toUpperCase()) ? String(src.qrEcc).toUpperCase() : 'M',
      qrThickness: Math.max(-2, Math.min(2, Math.round(Number(src.qrThickness ?? 0) || 0))),
      qrStyle: ['square', 'rounded', 'dots', 'classy', 'diamond', 'star', 'bars-v', 'bars-h', 'framed', 'micro-dots'].includes(src.qrStyle) ? src.qrStyle : 'square',
      barcodeType: ['code128', 'code39'].includes(src.barcodeType) ? src.barcodeType : 'code128',
      mediaType: ['gap', 'continuous', 'blackmark'].includes(src.mediaType) ? src.mediaType : 'gap',
      gapMm: Math.max(0, Math.min(10, Number(src.gapMm ?? 2) || 0)),
      darkness: Math.max(1, Math.min(15, Math.round(Number(src.darkness ?? 10) || 10))),
      rotation: [0, 90, 180, 270].includes(Number(src.rotation)) ? Number(src.rotation) : 0,
      offsetXMm: Math.max(-12, Math.min(12, Number(src.offsetXMm ?? 0) || 0)),
      offsetYMm: Math.max(-12, Math.min(12, Number(src.offsetYMm ?? 0) || 0)),
      codeType: ['qr', 'barcode', 'both', 'none'].includes(src.codeType) ? src.codeType : 'qr',
      codePos: ['left', 'right'].includes(src.codePos) ? src.codePos : 'left',
      codeScale: Math.max(50, Math.min(180, Math.round(Number(src.codeScale ?? 100) || 100))),
      barcodeAlign: ['left', 'center', 'right'].includes(src.barcodeAlign) ? src.barcodeAlign : 'center',
      barcodePos: ['bottom', 'top'].includes(src.barcodePos) ? src.barcodePos : 'bottom',
      tagCodePos: ['header', 'above-product', 'below-barcode', 'below-qr'].includes(src.tagCodePos) ? src.tagCodePos : 'header',
      freeLayout: !!src.freeLayout,
      fit100: !!src.fit100,
      alignOnRoll: src.alignOnRoll === 'center' ? 'center' : 'left',
      savedProfileName: String(src.savedProfileName || '').slice(0, 60),
      elementLayout: (src.elementLayout && typeof src.elementLayout === 'object') ? sanitizeElementLayout(src.elementLayout) : {},
      fontFamily: String(src.fontFamily || 'Arial, Helvetica, sans-serif').slice(0, 80),
      fontScale: Math.max(70, Math.min(140, Math.round(Number(src.fontScale ?? 100) || 100))),
      headerFontScale: Math.max(70, Math.min(140, Math.round(Number(src.headerFontScale ?? 100) || 100))),
      totalFontScale: Math.max(80, Math.min(160, Math.round(Number(src.totalFontScale ?? 115) || 115))),
      contentScale: Math.max(60, Math.min(150, Math.round(Number(src.contentScale ?? 100) || 100))),
      lineSpacing: Math.max(0.95, Math.min(1.45, Number(src.lineSpacing ?? 1.15) || 1.15)),
      boldAll: !!src.boldAll,
      italic: !!src.italic,
      uppercase: !!src.uppercase,
      wrapText: !!src.wrapText,
      textAlign: ['left', 'center', 'right'].includes(src.textAlign) ? src.textAlign : 'left',
      borderStyle: ['none', 'thin', 'thick', 'rounded'].includes(src.borderStyle) ? src.borderStyle : 'none',
      exactBorderGap: !!src.exactBorderGap,
      headerStyle: ['line', 'dashed', 'inverted', 'none'].includes(src.headerStyle) ? src.headerStyle : 'line',
      topLine: !!src.topLine,
      bottomLine: !!src.bottomLine,
      showCodeDivider: !!src.showCodeDivider,
      rowDividers: !!src.rowDividers,
      prefixGw: String(src.prefixGw !== undefined ? src.prefixGw : 'GW:').slice(0, 10),
      prefixNw: String(src.prefixNw !== undefined ? src.prefixNw : 'NW:').slice(0, 10),
      prefixHuid: String(src.prefixHuid !== undefined ? src.prefixHuid : 'HUID:').slice(0, 12),
      prefixSize: String(src.prefixSize !== undefined ? src.prefixSize : 'Sz:').slice(0, 10),
      shopShortName: String(src.shopShortName || '').slice(0, 32),
      footerText: String(src.footerText || '').slice(0, 40),
      respectProductPrintFlags: src.respectProductPrintFlags !== false,
      savedAt: Number(src.savedAt) > 0 ? Number(src.savedAt) : 0,
      fields
    };
  }
  function getTagLabelConfig() {
    const dev = getDevicePrinterPref();
    let cloudRaw = null;
    try {
      if (typeof pdfConfig === 'function') cloudRaw = pdfConfig('retail')?.tagLabelConfig || null;
      else if (typeof db !== 'undefined' && db?.pdfSettings?.retail?.tagLabelConfig) cloudRaw = db.pdfSettings.retail.tagLabelConfig;
    } catch (_) {}
    const devRaw = dev?.tagLabelConfig || null;
    const cAt = Number(cloudRaw?.savedAt) || 0;
    const dAt = Number(devRaw?.savedAt) || 0;
    const chosen = (devRaw && (!cloudRaw || dAt >= cAt)) ? devRaw : (cloudRaw || devRaw || null);
    return sanitizeTagLabelConfig(chosen, dev);
  }
  function saveTagLabelConfig(patch, syncCloud = true) {
    const cur = getTagLabelConfig();
    const nowMs = Date.now();
    const merged = Object.assign({}, cur, patch || {}, { savedAt: nowMs });
    if (patch && patch.fields && typeof patch.fields === 'object') {
      merged.fields = Object.assign({}, cur.fields, patch.fields);
    }
    const clean = sanitizeTagLabelConfig(merged, getDevicePrinterPref());
    clean.savedAt = nowMs;
    setDevicePrinterPref({
      tagSizePreset: clean.preset,
      tagWidthMm: clean.widthMm,
      tagHeightMm: clean.heightMm,
      btProtocol: clean.protocol,
      tagLabelConfig: clean
    });
    try {
      if (typeof db !== 'undefined' && db) {
        const baseRetail = (typeof pdfConfig === 'function' ? pdfConfig('retail') : (db.pdfSettings?.retail || {}));
        const nextRetail = Object.assign({}, baseRetail, {
          tagLabelConfig: clean,
          updatedAt: new Date(nowMs).toISOString()
        });
        db.pdfSettings = Object.assign({}, db.pdfSettings || {}, { retail: nextRetail });
        if (typeof glWritePdfMirror === 'function') glWritePdfMirror('retail', nextRetail);
        if (syncCloud && typeof save === 'function') save();
      }
    } catch (_) {}
    if (syncCloud) {
      try {
        if (typeof window.glRecordActivity === 'function') {
          window.glRecordActivity('Tag Label Preferences', clean.widthMm + '×' + clean.heightMm + 'mm · ' + clean.protocol.toUpperCase() + ' (Cloud Synced)');
        }
      } catch (_) {}
    }
    return clean;
  }

  function resolveBtProtocol(printerName, prefProto, isTag = false) {
    const p = String(prefProto || 'auto').toLowerCase();
    if (['detong', 'tspl', 'escpos-label', 'cpcl', 'zpl', 'escpos'].includes(p)) return p;
    const nm = String(printerName || '').toLowerCase();
    // Seznik LD0801 / DeTong / DothanTech / WePrint / Newyes / DP-series pocket labelers use native DothanTech 0x1F raster
    if (/seznik|ld08|ld-08|detong|dothan|dp-?2\d|dp-?3\d|dtp-?\d|weprint|newyes/.test(nm)) return 'detong';
    // Zebra ZPL family (ZD, ZQ, ZT, GK, GX, GC, GT, QL, iMZ)
    if (/zebra|zd\d|zq\d|zt\d|gk\d|gx\d|gc420|gt800|ql\d|imz|zpl/.test(nm)) return 'zpl';
    // Bixolon / HPRT / iDPRT / Urovo / Sewoo mobile CPCL labelers
    if (/bixolon|spp-?[rl]|hprt|hm-?[at]\d|idprt-?hm|urovo|k319|k329|sewoo|lk-?p|cpcl/.test(nm)) return 'cpcl';
    // Universal TSPL / TSPL2 label printers (TSC, Xprinter, Everycom, TVS, Munbyn, Rongta, Honeywell, Rugtek, Shreyans, Godex, Argox, Citizen, Gprinter, Gainscha, 4Barcode, Deli, Nelko, Jadens, Polono, Phomemo M110/M220, Vevor, Postek, SNBC, SPRT)
    if (/tsc|te2\d\d|ttp-?\d|tdp-?\d|alpha-?\d|xprinter|xp-|everycom|ec-|tvs|lp-?\d\d|munbyn|rongta|rp\d\d\d|rp-?\d|honeywell|pc42|rugtek|shreyans|godex|argox|citizen|cl-s|cl-e|gprinter|gp-|gainscha|gs-\d|hoin|4barcode|4b-|deli|dl-|nelko|pl\d\d|jadens|polono|idprt|phomemo|m110|m220|vevor|zenpert|snbc|btp-|sprt|sp-tl|postek|bar-?code|label|tspl/.test(nm)) return 'tspl';
    return isTag ? 'escpos-label' : 'escpos';
  }
  function canvasToMonoRows(canvas, dotW, invertForTspl = false, threshold = 185, forcedDotH = 0) {
    const sameW = canvas.width === dotW;
    const dotH = forcedDotH > 0
      ? Math.max(1, Math.round(forcedDotH))
      : (sameW ? canvas.height : Math.max(1, Math.round(canvas.height * (dotW / Math.max(1, canvas.width)))));
    const sameExact = sameW && canvas.height === dotH;
    const tmp = document.createElement('canvas');
    tmp.width = dotW; tmp.height = dotH;
    const ctx = tmp.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dotW, dotH);
    ctx.imageSmoothingEnabled = !sameExact;
    if (!sameExact) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, dotW, dotH);
    const img = ctx.getImageData(0, 0, dotW, dotH).data;
    const rowBytes = Math.ceil(dotW / 8);
    const data = new Uint8Array(rowBytes * dotH);
    let ptr = 0;
    for (let y = 0; y < dotH; y++) {
      for (let bx = 0; bx < rowBytes; bx++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit;
          let isDark = false;
          if (x < dotW) {
            const idx = (y * dotW + x) * 4;
            const luma = (299 * img[idx] + 587 * img[idx + 1] + 114 * img[idx + 2]) / 1000;
            isDark = luma < threshold;
          }
          // TSPL BITMAP: 0 = black dot, 1 = white; ESC/POS, DeTong, CPCL & ZPL: 1 = black dot, 0 = white
          if (invertForTspl ? !isDark : isDark) byte |= (0x80 >> bit);
        }
        data[ptr++] = byte;
      }
    }
    return { dotW, dotH, rowBytes, data };
  }
  function buildEscPosBytes(canvas, dotW, cut = true, darkness = 10) {
    // Native 1:1 203-DPI centering (544 dots centered inside 576 dots for 80mm; 368 inside 384 for 58mm) -> ZERO stretch blur, 100% identical to USB & LAN!
    let srcCanvas = canvas;
    if (canvas && canvas.width > 0 && canvas.width <= dotW && canvas.width >= dotW - 48) {
      const padL = Math.floor((dotW - canvas.width) / 2);
      const centered = document.createElement('canvas');
      centered.width = dotW;
      centered.height = canvas.height;
      const cctx = centered.getContext('2d');
      cctx.fillStyle = '#ffffff';
      cctx.fillRect(0, 0, dotW, canvas.height);
      cctx.imageSmoothingEnabled = false;
      cctx.drawImage(canvas, padL, 0);
      srcCanvas = centered;
    }
    const { dotH, rowBytes, data } = canvasToMonoRows(srcCanvas, dotW, false, darknessToThreshold(darkness, 165));
    // Trim leading & trailing pure-white pixel rows so printing starts cleanly at top edge of paper and cuts right after footer!
    let firstRow = 0, lastRow = dotH - 1;
    while (firstRow < dotH) {
      let any = false;
      const off = firstRow * rowBytes;
      for (let b = 0; b < rowBytes; b++) { if (data[off + b] !== 0) { any = true; break; } }
      if (any) break;
      firstRow++;
    }
    while (lastRow > firstRow) {
      let any = false;
      const off = lastRow * rowBytes;
      for (let b = 0; b < rowBytes; b++) { if (data[off + b] !== 0) { any = true; break; } }
      if (any) break;
      lastRow--;
    }
    const trimH = Math.max(1, lastRow - firstRow + 1);
    const trimmed = data.subarray(firstRow * rowBytes, (lastRow + 1) * rowBytes);
    const header = new Uint8Array([0x1B, 0x40, 0x1D, 0x76, 0x30, 0x00, rowBytes & 0xFF, (rowBytes >> 8) & 0xFF, trimH & 0xFF, (trimH >> 8) & 0xFF]);
    const footer = new Uint8Array(cut ? [0x1B, 0x4A, 0x58, 0x1D, 0x56, 0x42, 0x00, 0x1B, 0x40] : [0x0A, 0x0A]);
    const out = new Uint8Array(header.length + trimmed.length + footer.length);
    out.set(header, 0);
    out.set(trimmed, header.length);
    out.set(footer, header.length + trimmed.length);
    return out;
  }
  function dotsPerMmFor(opts) {
    return Number(opts?.dpi) === 300 ? 12 : 8;
  }
  function isPortable2InchHeadPrinter(printerName = '') {
    return /xp-?p\d|pt-?\d|gp-?m|m110|m220|rpp\d|rpp-|bp02|srs58|spp-?r2|hm-?[at]2|zq1|zq2|p50|b21|mpt-?ii|mtp-?2|mini|pocket/i.test(String(printerName || ''));
  }
  function resolveHeadDotCap(opts = {}, proto = '', printerName = '') {
    const dpm = dotsPerMmFor(opts);
    const explicitHead = Number(opts?.headWidthMm || 0);
    if (explicitHead >= 32 && explicitHead <= 110) {
      return Math.floor((explicitHead * dpm) / 8) * 8;
    }
    const rollW = Number(opts?.rollWidthMm || 0);
    const nm = String(printerName || opts?.printerName || opts?.lockedPrinterName || _btDevice?.name || '');
    const isLabelHead = (proto === 'tspl' || proto === 'zpl' || proto === 'cpcl') && !isPortable2InchHeadPrinter(nm);
    // Desktop 58mm TSPL/ZPL/CPCL label printers (Xprinter XP-235B, Everycom, Rugtek desktop, TVS, TSC) have a 56mm (448-dot) thermal head;
    // Portable 2-inch Bluetooth printers (Seznik LD0801, XP-P201A, GP-M322, M110/M220, RPP210, BP02) & 2" ESC/POS have a 48mm (384-dot) thermal head!
    if (rollW > 0 && rollW <= 60) {
      if (isLabelHead) return dpm === 12 ? 672 : 448; // 56mm full 58mm desktop label head
      return dpm === 12 ? 576 : 384; // 48mm 2-inch portable Bluetooth head
    }
    if (rollW > 60 && rollW <= 82) {
      if (isLabelHead) return dpm === 12 ? 960 : 640; // 80mm label head
      return dpm === 12 ? 864 : 576; // 72mm 3-inch head
    }
    if (rollW > 82 && rollW <= 110) return dpm === 12 ? 1248 : 832;
    return 0;
  }
  function resolveEffectiveTagHeadDots(cfg = {}, pref = null) {
    const dev = pref || getDevicePrinterPref();
    const sizeRoutes = dev?.sizeRoutes || {};
    const btRoute = cfg?.printerName
      || ((cfg?.lockedPrinterChannel === 'bluetooth' && cfg?.lockedPrinterName) ? cfg.lockedPrinterName : '')
      || (cfg?.lockedPrinterName || (sizeRoutes['Tag']?.printerName) || (_btDevice?.name) || dev?.printerName || '');
    let proto = String(cfg?.protocol || 'auto').toLowerCase();
    if (proto === 'auto') {
      proto = resolveBtProtocol(btRoute, 'auto', true);
    }
    return resolveHeadDotCap(cfg, proto, btRoute);
  }
  function resolveLabelDotWidth(wMm, opts = {}, proto = '') {
    const dpm = dotsPerMmFor(opts);
    // Exact byte-aligned width (ceil so 12.5mm = 100 -> 104 dots never shrinks, min 80 dots = 10mm)
    const rawDotW = Math.max(80, Math.ceil((wMm * dpm) / 8) * 8);
    const maxHeadDots = resolveHeadDotCap(opts, proto);
    return maxHeadDots > 0 ? Math.min(rawDotW, maxHeadDots) : rawDotW;
  }
  function resolveLabelMonoDims(wMm, hMm, opts = {}, proto = '') {
    const dpm = dotsPerMmFor(opts);
    const rawDotW = Math.max(80, Math.ceil((wMm * dpm) / 8) * 8);
    const rawDotH = Math.max(72, Math.round(hMm * dpm));
    const dotW = resolveLabelDotWidth(wMm, opts, proto);
    const headDots = resolveHeadDotCap(opts, proto);
    const cols = Math.max(1, Math.min(3, Number(opts?.columns) || 1));
    const isCont = String(opts?.mediaType || 'gap') === 'continuous';
    // Keep 100% FULL physical sticker height for all die-cut gap/blackmark labels & multi-column rows so labels NEVER squash vertically!
    const forcedDotH = (!isCont || cols > 1 || rawDotW <= dotW || (rawDotW / Math.max(1, dotW)) <= 1.6) ? rawDotH : 0;
    const actualWMm = Number(Math.min(wMm, dotW / dpm).toFixed(1));
    return { dotW, forcedDotH, actualWMm, dpm, headDots };
  }
  function scanCanvasDarkXBounds(canvas) {
    const w = canvas?.width || 0, h = canvas?.height || 0;
    if (!w || !h) return null;
    try {
      const ctx = canvas.getContext('2d');
      const data = ctx.getImageData(0, 0, w, h).data;
      let minX = w, maxX = -1;
      for (let y = 0; y < h; y++) {
        const rowOff = y * w * 4;
        for (let x = 0; x < w; x++) {
          const p = rowOff + x * 4;
          if (data[p] < 130 && data[p + 1] < 130 && data[p + 2] < 135) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
          }
        }
      }
      return maxX >= minX ? { minX, maxX, span: maxX - minX + 1 } : null;
    } catch (_) { return null; }
  }
  function computeHeadCropWindow(canvas, dotW, opts = {}) {
    const dpm = Math.max(4, Number(opts?.printDpi) || 203) / 25.4;
    const isCont = String(opts?.mediaType || 'gap') === 'continuous';
    const marginLeftPx = isCont ? Math.round((Number(opts?.marginLeftMm) || 0) * dpm) : 0;
    const marginRightPx = isCont ? Math.round((Number(opts?.marginRightMm) || 0) * dpm) : 0;
    const matrixW = Math.max(dotW, (canvas?.width || dotW) - marginLeftPx - marginRightPx);
    const centerCropX = marginLeftPx + Math.round((matrixW - dotW) / 2);
    if (opts?.alignOnRoll === 'center') {
      return { baseCropX: centerCropX, centerCropX, mode: 'center', bounds: null };
    }
    const bounds = scanCanvasDarkXBounds(canvas);
    if (!bounds) {
      return { baseCropX: marginLeftPx, centerCropX, mode: 'left', bounds: null };
    }
    const cols = Math.max(1, Math.min(3, Number(opts?.columns) || 1));
    const colGap = Number(opts?.columnGapMm ?? 2);
    // Wide-gap (>0.5mm) Auto multi-column rows (e.g. 52mm on 48mm head) deterministically keep symmetric [8..375] head centering across ALL tags regardless of product text length!
    if (!opts?.freeLayout && !isCont && cols > 1 && colGap > 0.5 && (Number(opts?.marginLeftMm) || 0) === 0 && (Number(opts?.marginRightMm) || 0) === 0 && bounds.minX >= centerCropX) {
      return { baseCropX: centerCropX, centerCropX, mode: 'auto-centered', bounds };
    }
    // Kiss-cut (<=0.5mm slit), Free-Layout edits & 1-Up labels ALWAYS keep exact 1:1 Nozzle-0 origin (zero hidden left chop!)
    return { baseCropX: marginLeftPx, centerCropX, mode: bounds.maxX < marginLeftPx + dotW ? 'left-exact' : 'left-overhang', bounds };
  }
  function applyRollCenterCanvas(canvas, dotW, forcedDotH, opts = {}, headDots = 0) {
    if (opts?.alignOnRoll !== 'center' || !headDots || headDots <= dotW + 8) {
      return { srcCanvas: canvas, outDotW: dotW };
    }
    const targetH = forcedDotH > 0 ? forcedDotH : Math.max(1, Math.round(canvas.height * (dotW / Math.max(1, canvas.width))));
    const padL = Math.floor((headDots - dotW) / 2);
    const centered = document.createElement('canvas');
    centered.width = headDots;
    centered.height = targetH;
    const cctx = centered.getContext('2d');
    cctx.fillStyle = '#ffffff';
    cctx.fillRect(0, 0, headDots, targetH);
    cctx.imageSmoothingEnabled = !(canvas.width === dotW && canvas.height === targetH);
    if (cctx.imageSmoothingEnabled) cctx.imageSmoothingQuality = 'high';
    cctx.drawImage(canvas, padL, 0, dotW, targetH);
    return { srcCanvas: centered, outDotW: headDots };
  }
  function prepareLabelCanvasForHead(canvas, dotW, forcedDotH, opts = {}, headDots = 0, explicitProto = '') {
    const proto = String(explicitProto || opts?.protocol || '').toLowerCase();
    const dpm = Math.max(4, Number(opts?.printDpi) || 203) / 25.4;
    const targetH = forcedDotH > 0 ? Math.max(1, Math.round(forcedDotH)) : canvas.height;
    const offXDots = Math.round((Number(opts?.offsetXMm) || 0) * dpm);
    // Universal horizontal Offset X (+/-) handled cleanly at pixel-exact head level for DeTong, TSPL, CPCL & ESC/POS-Label (ZPL uses ^LS)
    const applyOffXHere = (proto === 'detong' || proto === 'tspl' || proto === 'escpos-label' || proto === 'cpcl');
    const effOffXDots = applyOffXHere ? offXDots : 0;

    // 1:1 Horizontal Head Crop when ANY row/label (1-Up or 2/3-Up) exceeds physical printhead width -> NEVER horizontally squashes labels!
    if (canvas.width > dotW && canvas.height === targetH) {
      const { baseCropX } = computeHeadCropWindow(canvas, dotW, opts);
      // Positive Offset X shifts printed content RIGHT -> sample window moves LEFT (-effOffXDots)
      const cropX = baseCropX - effOffXDots;
      const cropped = document.createElement('canvas');
      cropped.width = dotW;
      cropped.height = targetH;
      const cctx = cropped.getContext('2d');
      cctx.fillStyle = '#ffffff';
      cctx.fillRect(0, 0, dotW, targetH);
      cctx.imageSmoothingEnabled = false;
      const srcX = Math.max(0, cropX);
      const srcEnd = Math.min(canvas.width, cropX + dotW);
      const dstX = Math.max(0, -cropX);
      const copyW = Math.max(0, srcEnd - srcX);
      if (copyW > 0) cctx.drawImage(canvas, srcX, 0, copyW, targetH, dstX, 0, copyW, targetH);
      return { srcCanvas: cropped, outDotW: dotW };
    }
    const baseOut = applyRollCenterCanvas(canvas, dotW, forcedDotH, opts, headDots);
    // Also honor Offset X when cols > 1 row fits inside head width (e.g. 20x15 2-Up on 48mm, or 25x15 2-Up on 56mm)!
    if (effOffXDots !== 0 && baseOut.srcCanvas && baseOut.srcCanvas.height === targetH) {
      const shifted = document.createElement('canvas');
      shifted.width = baseOut.outDotW;
      shifted.height = targetH;
      const sctx = shifted.getContext('2d');
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, baseOut.outDotW, targetH);
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(baseOut.srcCanvas, effOffXDots, 0);
      return { srcCanvas: shifted, outDotW: baseOut.outDotW };
    }
    return baseOut;
  }
  function buildEscPosLabelBytes(canvas, wMm, hMm, opts = {}) {
    const { dotW, forcedDotH, dpm, headDots } = resolveLabelMonoDims(wMm, hMm, opts, 'escpos-label');
    const { srcCanvas, outDotW } = prepareLabelCanvasForHead(canvas, dotW, forcedDotH, opts, headDots, 'escpos-label');
    const { dotH, rowBytes, data } = canvasToMonoRows(srcCanvas, outDotW, false, darknessToThreshold(opts.darkness ?? 10, 185), forcedDotH);
    const media = String(opts.mediaType || 'gap');
    const shiftDots = Math.round((Number(opts.offsetYMm) || 0) * dpm);
    // Preserve exact top margin at Offset Y = 0; keep full dotH rows on Offset Y >= 0 unless negative offset pulls up
    let effStartRow = 0;
    let effEndRow = dotH;
    const isBlankRow = (ry) => {
      const b = ry * rowBytes;
      for (let i = 0; i < rowBytes; i++) if (data[b + i] !== 0) return false;
      return true;
    };
    let remRevDots = 0;
    if (media !== 'continuous') {
      if (shiftDots < 0) {
        const wantUp = Math.abs(shiftDots);
        const maxSkip = Math.min(wantUp, Math.max(0, effEndRow - 8));
        while (effStartRow < maxSkip && isBlankRow(effStartRow)) effStartRow++;
        remRevDots = Math.max(0, wantUp - effStartRow);
      } else if (shiftDots > 0) {
        effEndRow = Math.min(effEndRow, Math.max(8, dotH - shiftDots));
      }
    } else if (shiftDots < 0) {
      remRevDots = Math.abs(shiftDots);
    }
    const trimH = Math.max(1, effEndRow - effStartRow);
    const trimData = (effStartRow === 0 && effEndRow === dotH) ? data : data.subarray(effStartRow * rowBytes, effEndRow * rowBytes);
    // Hardware vertical start shift: remaining negative Offset Y uses ESC K (reverse feed up); positive uses ESC J (feed down)
    const feedPre = remRevDots > 0
      ? [0x1B, 0x4B, Math.min(96, remRevDots)]
      : (shiftDots > 0 ? [0x1B, 0x4A, Math.min(96, shiftDots)] : []);
    const header = new Uint8Array([0x1B, 0x40, ...feedPre, 0x1D, 0x76, 0x30, 0x00, rowBytes & 0xFF, (rowBytes >> 8) & 0xFF, trimH & 0xFF, (trimH >> 8) & 0xFF]);
    // Gap/blackmark label mode uses GS FF (0x1D 0x0C) to stop cleanly at the next label gap; Auto-Cut adds GS V B 0!
    const cutTail = opts.postPrintMode === 'cut' ? [0x1D, 0x56, 0x42, 0x00] : [];
    const footer = media === 'continuous'
      ? new Uint8Array([0x1B, 0x4A, 28, ...cutTail])
      : new Uint8Array([0x1D, 0x0C, ...cutTail]);
    const out = new Uint8Array(header.length + trimData.length + footer.length);
    out.set(header, 0);
    out.set(trimData, header.length);
    out.set(footer, header.length + trimData.length);
    return out;
  }
  let _dtPageSeq = 1;
  function nextDtPageKey() {
    const k = _dtPageSeq;
    _dtPageSeq = (_dtPageSeq % 65534) + 1;
    return k;
  }
  function dtEncodeShort(v) {
    const n = Math.max(0, Math.round(Number(v) || 0));
    if (n < 192) return [n & 0xFF];
    if (n < 16384) return [((n >>> 8) | 0xC0) & 0xFF, n & 0xFF];
    return [((n >>> 16) | 0xC0) & 0xFF, (n >>> 8) & 0xFF, n & 0xFF];
  }
  function dtBuildCmd(cmd, dataArr) {
    const d = Array.isArray(dataArr) ? dataArr : [];
    const packet = [0x1F, cmd & 0xFF, ...dtEncodeShort(d.length), ...d];
    let sum = 0;
    for (let i = 1; i < packet.length; i++) sum += packet[i] & 0xFF;
    packet.push((~sum) & 0xFF);
    return packet;
  }
  function buildDetongBytes(canvas, wMm, hMm, opts = {}) {
    const { dotW, forcedDotH, dpm, headDots } = resolveLabelMonoDims(wMm, hMm, opts, 'detong');
    const { srcCanvas, outDotW } = prepareLabelCanvasForHead(canvas, dotW, forcedDotH, opts, headDots, 'detong');
    const { dotH, rowBytes, data } = canvasToMonoRows(srcCanvas, outDotW, false, darknessToThreshold(opts.darkness ?? 10, 192), forcedDotH);
    const media = String(opts.mediaType || 'gap');
    // Official DothanTech / Seznik LPAPI GapType (0x42): 0=Continuous, 2=Die-cut Gap, 3=Black Mark!
    const paperType = media === 'continuous' ? 0 : (media === 'blackmark' ? 3 : 2);
    // DothanTech V2 Darkness (0x43): valid range 0..14
    const density = Math.max(0, Math.min(14, Math.round((Number(opts.darkness ?? 10) || 10) - 1)));
    // DothanTech V2 GapLength (0x45): units are 0.01mm (valid 50..4194303), so 2mm = 200!
    const gapHundredths = Math.max(50, Math.min(4194303, Math.round((Number(opts.gapMm ?? 2) || 2) * 100)));
    // Measure leading blank white rows so die-cut Gap/Black-mark pulls up cleanly to counter Seznik's ~0.5mm (+4 dot) optical stop without EVER eating top ink!
    let leadWhite = 0;
    while (leadWhite < dotH) {
      const base = leadWhite * rowBytes;
      let any = false;
      for (let bx = 0; bx < rowBytes; bx++) { if (data[base + bx] !== 0) { any = true; break; } }
      if (any) break;
      leadWhite++;
    }
    const gapSensorYBias = media === 'continuous' ? 0 : -Math.min(4, Math.max(0, leadWhite - 2));
    const offYDots = gapSensorYBias + Math.round((Number(opts.offsetYMm) || 0) * dpm);
    const speedRaw = (opts.printSpeed !== undefined && opts.printSpeed !== null && opts.printSpeed !== '')
      ? Math.round(Number(opts.printSpeed) || 0)
      : 0;
    // Map UI 1..6 ips (default 3 ips) to DothanTech V2 0x44 (0=Slowest crisp continuous ~4.9 KB/s over BLE .. 4=Fastest) so default speed never outruns BLE stream!
    const speedWire = speedRaw <= 3 ? 0 : Math.max(0, Math.min(4, speedRaw - 3));
    const cmds = [];
    const pageKey = nextDtPageKey();
    // Pre-latch settings + official DothanTech V2 StartPage sequence: 0x20 (StartPage) MUST precede 0x27 (PageWidth), 0x42 (GapType), 0x45 (GapLength), 0x26 (TotalLines)!
    cmds.push(...dtBuildCmd(0x43, [density]));
    cmds.push(...dtBuildCmd(0x44, [speedWire]));
    cmds.push(...dtBuildCmd(0x42, [paperType]));
    if (paperType !== 0) cmds.push(...dtBuildCmd(0x45, dtEncodeShort(gapHundredths)));
    cmds.push(...dtBuildCmd(0x20, [(pageKey >> 8) & 0xFF, pageKey & 0xFF, 0, 0, 0, 0, 0, 0]));
    cmds.push(...dtBuildCmd(0x27, dtEncodeShort(rowBytes)));
    cmds.push(...dtBuildCmd(0x42, [paperType]));
    if (paperType !== 0) cmds.push(...dtBuildCmd(0x45, dtEncodeShort(gapHundredths)));
    cmds.push(...dtBuildCmd(0x26, dtEncodeShort(dotH)));

    // Build exact dotH output rows with Offset Y applied + track heat statistics for official 0x25 HeatControl!
    let pendingWhite = 0;
    let lastRow = null, lastKey = '', repeat = 0;
    let maxDarkDots = 0, sumDarkDots = 0;
    const flushWhite = () => {
      if (pendingWhite <= 0) return;
      cmds.push(...dtBuildCmd(0x22, dtEncodeShort(pendingWhite - 1)));
      pendingWhite = 0;
    };
    const flushDark = () => {
      if (!lastRow) return;
      let startByte = 0;
      while (startByte < lastRow.length && lastRow[startByte] === 0) startByte++;
      let endByte = lastRow.length;
      while (endByte > startByte && lastRow[endByte - 1] === 0) endByte--;
      const trimmed = lastRow.slice(startByte, endByte);
      const skips = Math.min(191, startByte);
      const payload = skips < startByte
        ? [...new Array(startByte - skips).fill(0), ...trimmed]
        : trimmed;
      cmds.push(...dtBuildCmd(0x21, [...dtEncodeShort(repeat - 1), ...dtEncodeShort(skips), ...payload]));
      lastRow = null;
      lastKey = '';
      repeat = 0;
    };
    for (let y = 0; y < dotH; y++) {
      const srcY = y - offYDots;
      let allWhite = true;
      let row = null;
      if (srcY >= 0 && srcY < dotH) {
        const base = srcY * rowBytes;
        for (let bx = 0; bx < rowBytes; bx++) {
          if (data[base + bx] !== 0) { allWhite = false; break; }
        }
        if (!allWhite) {
          row = new Array(rowBytes);
          let rowOnes = 0;
          for (let bx = 0; bx < rowBytes; bx++) {
            const v = data[base + bx];
            row[bx] = v;
            if (v) {
              let x = v;
              while (x) { rowOnes += (x & 1); x >>>= 1; }
            }
          }
          if (rowOnes > maxDarkDots) maxDarkDots = rowOnes;
          sumDarkDots += rowOnes;
        }
      }
      if (allWhite) {
        flushDark();
        pendingWhite++;
      } else {
        flushWhite();
        const key = row.join(',');
        if (key === lastKey && repeat < 16384) {
          repeat++;
        } else {
          flushDark();
          lastRow = row;
          lastKey = key;
          repeat = 1;
        }
      }
    }
    flushDark();
    flushWhite();
    const avgDarkDots = Math.min(16383, Math.round(sumDarkDots / Math.max(1, dotH)));
    const maxClamped = Math.min(16383, maxDarkDots);
    cmds.push(...dtBuildCmd(0x25, [0xC0 | ((maxClamped >> 8) & 0x3F), maxClamped & 0xFF, 0xC0 | ((avgDarkDots >> 8) & 0x3F), avgDarkDots & 0xFF]));
    cmds.push(...dtBuildCmd(0x28, []));
    return new Uint8Array(cmds);
  }
  function buildTsplBytes(canvas, wMm, hMm, opts = {}) {
    const { dotW, forcedDotH, actualWMm, dpm, headDots } = resolveLabelMonoDims(wMm, hMm, opts, 'tspl');
    const { srcCanvas, outDotW } = prepareLabelCanvasForHead(canvas, dotW, forcedDotH, opts, headDots, 'tspl');
    const { dotH, rowBytes, data } = canvasToMonoRows(srcCanvas, outDotW, true, darknessToThreshold(opts.darkness ?? 10, 185), forcedDotH);
    const media = String(opts.mediaType || 'gap');
    const gapMm = Math.max(0, Math.min(10, Number(opts.gapMm ?? 2) || 2));
    const density = Math.max(1, Math.min(15, Math.round(Number(opts.darkness ?? 10) || 10)));
    const speed = Math.max(1, Math.min(6, Math.round(Number(opts.printSpeed ?? 3) || 3)));
    const dir = Number(opts.feedDirection) === 0 ? 0 : 1;
    // Hardware vertical offset via TSPL SHIFT; horizontal offset (+/-) is already applied 1:1 in prepareLabelCanvasForHead so negative & positive Offset X work identically across all TSPL models!
    const shiftDots = Math.round((Number(opts.offsetYMm) || 0) * dpm);
    const postModeCmd = opts.postPrintMode === 'peel'
      ? 'SET PEEL ON\r\nSET TEAR OFF\r\nSET CUTTER OFF\r\n'
      : (opts.postPrintMode === 'cut' ? 'SET CUTTER 1\r\nSET PEEL OFF\r\nSET TEAR OFF\r\n' : 'SET TEAR ON\r\nSET PEEL OFF\r\nSET CUTTER OFF\r\n');
    const gapCmd = media === 'continuous'
      ? 'GAP 0 mm,0 mm\r\n'
      : (media === 'blackmark' ? ('BLINE ' + gapMm + ' mm,0 mm\r\n') : ('GAP ' + gapMm + ' mm,0 mm\r\n'));
    const enc = new TextEncoder();
    const head = enc.encode(
      'SIZE ' + actualWMm + ' mm,' + hMm + ' mm\r\n'
      + gapCmd
      + 'OFFSET 0 mm\r\n'
      + 'SHIFT ' + shiftDots + '\r\n'
      + 'SPEED ' + speed + '\r\n'
      + 'DENSITY ' + density + '\r\n'
      + 'DIRECTION ' + dir + ',0\r\n'
      + 'REFERENCE 0,0\r\n'
      + postModeCmd
      + 'CLS\r\n'
      + 'BITMAP 0,0,' + rowBytes + ',' + dotH + ',0,'
    );
    const tail = enc.encode('\r\nPRINT 1,1\r\n');
    const out = new Uint8Array(head.length + data.length + tail.length);
    out.set(head, 0);
    out.set(data, head.length);
    out.set(tail, head.length + data.length);
    return out;
  }
  function buildCpclBytes(canvas, wMm, hMm, opts = {}) {
    const { dotW, forcedDotH, dpm, headDots } = resolveLabelMonoDims(wMm, hMm, opts, 'cpcl');
    const dpiVal = dpm === 12 ? 300 : 200;
    const { srcCanvas, outDotW } = prepareLabelCanvasForHead(canvas, dotW, forcedDotH, opts, headDots, 'cpcl');
    const { dotH, rowBytes, data } = canvasToMonoRows(srcCanvas, outDotW, false, darknessToThreshold(opts.darkness ?? 10, 185), forcedDotH);
    const offYDots = Math.round((Number(opts.offsetYMm) || 0) * dpm);
    const shifted = offYDots === 0 ? data : (() => {
      const buf = new Uint8Array(data.length);
      for (let y = 0; y < dotH; y++) {
        const sy = y - offYDots;
        if (sy >= 0 && sy < dotH) {
          buf.set(data.subarray(sy * rowBytes, (sy + 1) * rowBytes), y * rowBytes);
        }
      }
      return buf;
    })();
    let hex = '';
    for (let i = 0; i < shifted.length; i++) hex += shifted[i].toString(16).padStart(2, '0').toUpperCase();
    const media = String(opts.mediaType || 'gap');
    const speed = Math.max(1, Math.min(5, Math.round(Number(opts.printSpeed ?? 3) || 3)));
    const sense = media === 'continuous' ? '' : (media === 'blackmark' ? 'BAR-SENSE\r\nFORM\r\n' : 'GAP-SENSE\r\nFORM\r\n');
    const cmd = '! 0 ' + dpiVal + ' ' + dpiVal + ' ' + dotH + ' 1\r\nPAGE-WIDTH ' + outDotW + '\r\nSPEED ' + speed + '\r\nEG ' + rowBytes + ' ' + dotH + ' 0 0 ' + hex + '\r\n' + sense + 'PRINT\r\n';
    return new TextEncoder().encode(cmd);
  }
  function buildZplBytes(canvas, wMm, hMm, opts = {}) {
    const { dotW, forcedDotH, dpm, headDots } = resolveLabelMonoDims(wMm, hMm, opts, 'zpl');
    const { srcCanvas, outDotW } = prepareLabelCanvasForHead(canvas, dotW, forcedDotH, opts, headDots, 'zpl');
    const { dotH, rowBytes, data } = canvasToMonoRows(srcCanvas, outDotW, false, darknessToThreshold(opts.darkness ?? 10, 185), forcedDotH);
    let hex = '';
    for (let i = 0; i < data.length; i++) hex += data[i].toString(16).padStart(2, '0').toUpperCase();
    const total = data.length;
    const zplDark = Math.max(5, Math.min(30, Math.round((Number(opts.darkness ?? 10) || 10) * 2)));
    const speed = Math.max(1, Math.min(6, Math.round(Number(opts.printSpeed ?? 3) || 3)));
    const dirCmd = Number(opts.feedDirection) === 0 ? '^POI' : '^PON';
    const modeCmd = opts.postPrintMode === 'peel' ? '^MMP' : (opts.postPrintMode === 'cut' ? '^MMC' : '^MMT');
    const ltDots = Math.max(-120, Math.min(120, Math.round((Number(opts.offsetYMm) || 0) * dpm)));
    const lsDots = Math.max(-120, Math.min(120, Math.round((Number(opts.offsetXMm) || 0) * dpm)));
    const cmd = '^XA^PW' + outDotW + '^LL' + dotH + '^LT' + ltDots + '^LS' + lsDots + '^PR' + speed + '^SD' + zplDark + dirCmd + modeCmd + '^FO0,0^GFA,' + total + ',' + total + ',' + rowBytes + ',' + hex + '^FS^PQ1^XZ\r\n';
    return new TextEncoder().encode(cmd);
  }
  async function calibrateLabelPrinter(explicitName = '', explicitPort = '', cfgOverride = null) {
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), cfgOverride || {}), getDevicePrinterPref());
    const readyTgt = await ensureBluetoothTargetReady(explicitName, explicitPort, true);
    if (!readyTgt.ok) return { ok: false, error: 'Connect or pair your Bluetooth label printer first to calibrate its gap / black-mark sensor.' };
    const tgt = { name: readyTgt.name, port: readyTgt.port };
    const proto = resolveBtProtocol(tgt.name, cfg.protocol, true);
    const enc = new TextEncoder();
    let bytes;
    if (proto === 'tspl') {
      const cols = Math.max(1, Math.min(3, Number(cfg.columns) || 1));
      const rotSlot = cols > 1 && !!cfg.rotateEachTag90;
      const slotW = rotSlot ? cfg.heightMm : cfg.widthMm;
      const slotH = rotSlot ? cfg.widthMm : cfg.heightMm;
      const rowWMm = Number((slotW * cols + (cols > 1 ? Number(cfg.columnGapMm ?? 2) : 0) * (cols - 1)).toFixed(1));
      const { actualWMm } = resolveLabelMonoDims(rowWMm, slotH, cfg, 'tspl');
      const gapMm = Math.max(0, Math.min(10, Number(cfg.gapMm ?? 2) || 2));
      const detCmd = cfg.mediaType === 'blackmark' ? ('BLINE ' + gapMm + ' mm,0 mm\r\nBLINEDETECT\r\n') : ('GAP ' + gapMm + ' mm,0 mm\r\nGAPDETECT\r\n');
      bytes = enc.encode('SIZE ' + actualWMm + ' mm,' + slotH + ' mm\r\nOFFSET 0 mm\r\nSHIFT 0\r\n' + detCmd);
    } else if (proto === 'zpl') {
      bytes = enc.encode('~JC\r\n');
    } else if (proto === 'cpcl') {
      bytes = enc.encode('! 0 200 200 40 1\r\n' + (cfg.mediaType === 'blackmark' ? 'BAR-SENSE' : 'GAP-SENSE') + '\r\nFORM\r\nPRINT\r\n');
    } else if (proto === 'detong') {
      const cols = Math.max(1, Math.min(3, Number(cfg.columns) || 1));
      const rotSlot = cols > 1 && !!cfg.rotateEachTag90;
      const slotH = rotSlot ? cfg.widthMm : cfg.heightMm;
      const dpm = dotsPerMmFor(cfg);
      const calLines = Math.max(40, Math.min(800, Math.round((Number(slotH) || 15) * dpm)));
      const paperType = cfg.mediaType === 'continuous' ? 0 : (cfg.mediaType === 'blackmark' ? 3 : 2);
      const gapHundredths = Math.max(50, Math.min(4194303, Math.round((Number(cfg.gapMm ?? 2) || 2) * 100)));
      const headW = resolveHeadDotCap(cfg, 'detong') || 384;
      const pageKey = nextDtPageKey();
      // Feed 1 full physical sticker height (e.g. 120 lines for 15mm) so Seznik's optical gap sensor scans & locks onto the next die-cut label edge!
      bytes = new Uint8Array([
        ...dtBuildCmd(0x43, [Math.max(0, Math.min(14, Math.round((Number(cfg.darkness ?? 10) || 10) - 1)))]),
        ...dtBuildCmd(0x44, [0]),
        ...dtBuildCmd(0x42, [paperType]),
        ...(paperType !== 0 ? dtBuildCmd(0x45, dtEncodeShort(gapHundredths)) : []),
        ...dtBuildCmd(0x20, [(pageKey >> 8) & 0xFF, pageKey & 0xFF, 0, 0, 0, 0, 0, 0]),
        ...dtBuildCmd(0x27, dtEncodeShort(Math.ceil(headW / 8))),
        ...dtBuildCmd(0x42, [paperType]),
        ...(paperType !== 0 ? dtBuildCmd(0x45, dtEncodeShort(gapHundredths)) : []),
        ...dtBuildCmd(0x26, dtEncodeShort(calLines)),
        ...dtBuildCmd(0x22, dtEncodeShort(calLines - 1)),
        ...dtBuildCmd(0x28, [])
      ]);
    } else {
      bytes = new Uint8Array([0x1B, 0x40, 0x1D, 0x0C]);
    }
    const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
    return res?.ok
      ? { ok: true, protocol: proto, message: '📐 Sensor calibration sent (' + proto.toUpperCase() + ' · ' + cfg.mediaType + ') to ' + (tgt.name || 'Label Printer') + '!' }
      : { ok: false, error: res?.error || 'Could not send sensor calibration command.' };
  }
  function buildTagProtocolBytes(proto, canvas, wMm, hMm, opts = {}, isLast = true) {
    if (proto === 'detong') return buildDetongBytes(canvas, wMm, hMm, opts);
    if (proto === 'tspl') return buildTsplBytes(canvas, wMm, hMm, opts);
    if (proto === 'cpcl') return buildCpclBytes(canvas, wMm, hMm, opts);
    if (proto === 'zpl') return buildZplBytes(canvas, wMm, hMm, opts);
    if (proto === 'escpos') return buildEscPosBytes(canvas, resolveLabelDotWidth(wMm, opts), isLast, opts.darkness ?? 10);
    return buildEscPosLabelBytes(canvas, wMm, hMm, opts);
  }
  function resolveActiveBtTarget(explicitName, explicitPort) {
    const pref = getDevicePrinterPref();
    const tagCfg = getTagLabelConfig();
    const sizeRoutes = pref?.sizeRoutes || {};
    const tagRoute = sizeRoutes['Tag'] && sizeRoutes['Tag'].channel === 'bluetooth' ? sizeRoutes['Tag'] : null;
    const btRoute = (explicitName && Object.values(sizeRoutes).find(r => r && r.channel === 'bluetooth' && r.printerName === explicitName))
      || tagRoute
      || Object.values(sizeRoutes).find(r => r && r.channel === 'bluetooth') || null;
    const name = explicitName || btRoute?.printerName || (_btDevice?.name) || pref?.printerName || '';
    const port = explicitPort || btRoute?.port || pref?.port || '';
    return { name, port, protocol: tagCfg.protocol || pref?.btProtocol || 'auto' };
  }
  async function attachBleDeviceGatt(device) {
    if (!device || !device.gatt) throw new Error('Bluetooth device does not support GATT.');
    const server = device.gatt.connected ? device.gatt : await device.gatt.connect();
    let writable = null;
    let flowChar = null;
    const pickBestWriteChar = (chars) =>
      chars.find(c => /0000ff02|2af1|ffe1/i.test(String(c.uuid || '')) && (c.properties.write || c.properties.writeWithoutResponse))
      || chars.find(c => c.properties.writeWithoutResponse)
      || chars.find(c => c.properties.write)
      || null;
    for (const suuid of BT_SERVICE_UUIDS) {
      try {
        const svc = await server.getPrimaryService(suuid);
        const chars = await svc.getCharacteristics();
        writable = pickBestWriteChar(chars);
        if (writable) {
          flowChar = chars.find(c => /0000ff03/i.test(String(c.uuid || '')) && (c.properties.notify || c.properties.indicate)) || null;
          break;
        }
      } catch (_) {}
    }
    if (!writable && typeof server.getPrimaryServices === 'function') {
      try {
        const allSvcs = await server.getPrimaryServices();
        for (const svc of allSvcs) {
          const chars = await svc.getCharacteristics().catch(() => []);
          writable = pickBestWriteChar(chars);
          if (writable) {
            flowChar = chars.find(c => /0000ff03/i.test(String(c.uuid || '')) && (c.properties.notify || c.properties.indicate)) || null;
            break;
          }
        }
      } catch (_) {}
    }
    if (!writable) throw new Error('Device paired via BLE but no writable print service found — if this is a Classic Bluetooth SPP printer (e.g. Seznik LD0801), pair it once in Windows/Android Bluetooth Settings and click Scan All 4 Channels.');
    _btDevice = device;
    _btChar = writable;
    _btFlowChar = flowChar || null;
    _btFlowInFlight = 0;
    _btFlowCreditSeen = false;
    _btFlowStatusOnly = false;
    _btFlowNotifyActive = false;
    if (flowChar) {
      try {
        if (!flowChar.__glFlowBound) {
          flowChar.__glFlowBound = true;
          flowChar.addEventListener('characteristicvaluechanged', (ev) => {
            const dv = ev?.target?.value;
            let credits = 1;
            if (dv && dv.byteLength >= 2) {
              const b0 = dv.getUint8(0);
              const b1 = dv.getUint8(1);
              // Official DothanTech PDBT33F ff03 sends [0x01, 0x01] (+1 credit) or [0x01, 0x00] (pause/0 credits); ignore non-0x01 event packets!
              credits = b0 === 0x01 ? ((b1 >= 1 && b1 <= 16) ? b1 : 0) : 0;
            } else if (dv && dv.byteLength === 1) {
              credits = dv.getUint8(0) > 0 ? 1 : 0;
            }
            if (credits > 0) {
              _btFlowCreditSeen = true;
              _btFlowStatusOnly = false;
              _btFlowNotifyActive = true;
              _btFlowInFlight = Math.max(0, _btFlowInFlight - credits);
              const w = _btFlowWaiters.splice(0, _btFlowWaiters.length);
              w.forEach(fn => { try { fn(); } catch (_) {} });
            }
          });
        }
        await flowChar.startNotifications();
        _btFlowNotifyActive = true;
      } catch (_) {}
    }
    saveBleInfo(device);
    if (!device.__glDisconnBound) {
      device.__glDisconnBound = true;
      device.addEventListener('gattserverdisconnected', () => {
        _btChar = null;
        _btFlowChar = null;
        _btFlowCreditSeen = false;
        _btFlowStatusOnly = false;
        _btFlowNotifyActive = false;
        _btFlowInFlight = 0;
      });
    }
    // Brief GATT settle pause so the very first print job after wakeup never loses packet #0!
    await new Promise(r => setTimeout(r, 120));
    return true;
  }

  function persistAutoDiscoveredBtPort(printerName, portStr) {
    try {
      const p = String(portStr || '').trim();
      if (!p) return;
      const pref = getDevicePrinterPref();
      const routes = Object.assign({}, pref.sizeRoutes || {});
      let changed = false;
      Object.keys(routes).forEach(sz => {
        if (routes[sz] && routes[sz].channel === 'bluetooth' && (!routes[sz].port || /web bluetooth/i.test(routes[sz].port))) {
          routes[sz] = Object.assign({}, routes[sz], { port: p, printerName: printerName || routes[sz].printerName });
          changed = true;
        }
      });
      if (changed || !pref.port || /web bluetooth/i.test(pref.port)) {
        setDevicePrinterPref({ port: p, printerName: printerName || pref.printerName, sizeRoutes: routes });
      }
    } catch (_) {}
  }

  // Zero-popup seamless Bluetooth auto-reconnect across Android Native SPP, Windows Paired System BT COM, and Chrome Web Bluetooth getDevices()
  async function trySilentReconnectBluetooth(preferredName = '', preferredPort = '') {
    const tgt = resolveActiveBtTarget(preferredName, preferredPort);
    const wantName = String(preferredName || tgt.name || loadSavedBleInfo()?.name || '').trim();
    const wantPort = String(preferredPort || tgt.port || '').trim();
    const cleanMatch = (a, b) => {
      const na = String(a || '').toLowerCase().replace(/\s*\(bt\s+com\d+\)/g, '').trim();
      const nb = String(b || '').toLowerCase().replace(/\s*\(bt\s+com\d+\)/g, '').trim();
      return !!(na && nb && (na === nb || na.includes(nb) || nb.includes(na)));
    };

    // 1. Native Android Classic Bluetooth SPP (never asks to pair again!)
    if (hasNativeAndroidBt()) {
      if (/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(wantPort)) {
        return { ok: true, mode: 'android', port: wantPort, name: wantName };
      }
      const nbt = listNativeAndroidBtDevices();
      const devs = Array.isArray(nbt.devices) ? nbt.devices : [];
      const match = devs.find(d => cleanMatch(d.name, wantName))
        || (devs.length === 1 ? devs[0] : devs.find(d => /seznik|ld08|detong|printer|pos|mpt|mtp|rpp|xp-|tsc|tvs|everycom|rugtek|shreyans|label|thermal|bt-/i.test(String(d.name || ''))));
      if (match && match.address) {
        persistAutoDiscoveredBtPort(match.name || wantName, match.address);
        return { ok: true, mode: 'android', port: match.address, name: match.name || wantName };
      }
    }

    // 2. Windows PC Paired System Bluetooth Serial COM Bridge (ZERO Chrome pairing prompts forever!)
    if (/^COM\d{1,3}$/i.test(wantPort)) {
      return { ok: true, mode: 'wincom', port: wantPort.toUpperCase(), name: wantName };
    }
    if (!isMobileDevice()) {
      try {
        const info = await listLocalPrinters(false, true);
        const btComs = (info?.details || []).filter(d => d && (d.isBtCom || /^COM\d{1,3}$/i.test(String(d.port || ''))));
        if (btComs.length) {
          const match = btComs.find(d => cleanMatch(d.name, wantName))
            || (btComs.length === 1 ? btComs[0] : btComs.find(d => /seznik|ld08|detong|printer|pos|mpt|mtp|rpp|xp-|tsc|tvs|everycom|rugtek|shreyans|label|thermal|bt/i.test(String(d.name || ''))))
            || btComs[0];
          if (match && /^COM\d{1,3}$/i.test(String(match.port || ''))) {
            const comPort = String(match.port).toUpperCase();
            persistAutoDiscoveredBtPort(match.name || wantName, comPort);
            return { ok: true, mode: 'wincom', port: comPort, name: match.name || wantName };
          }
        }
      } catch (_) {}
    }

    // 3. Chrome / Edge Web Bluetooth silent GATT reconnect via navigator.bluetooth.getDevices() (ZERO Pair picker!)
    if (_btChar && _btDevice?.gatt?.connected) {
      return { ok: true, mode: 'ble', port: 'Web Bluetooth (BLE)', name: _btDevice.name || wantName };
    }
    if (_btReconnectingPromise) return _btReconnectingPromise;
    _btReconnectingPromise = (async () => {
      try {
        if (_btDevice?.gatt) {
          await attachBleDeviceGatt(_btDevice);
          return { ok: true, mode: 'ble', port: 'Web Bluetooth (BLE)', name: _btDevice.name || wantName };
        }
        if (navigator.bluetooth && typeof navigator.bluetooth.getDevices === 'function') {
          const saved = loadSavedBleInfo();
          const granted = await navigator.bluetooth.getDevices().catch(() => []);
          if (Array.isArray(granted) && granted.length) {
            const dev = (saved?.id && granted.find(d => d.id === saved.id))
              || (wantName && granted.find(d => cleanMatch(d.name, wantName)))
              || (saved?.name && granted.find(d => cleanMatch(d.name, saved.name)))
              || (granted.length === 1 ? granted[0] : null);
            if (dev) {
              try {
                await attachBleDeviceGatt(dev);
                return { ok: true, mode: 'ble', port: 'Web Bluetooth (BLE)', name: dev.name || wantName };
              } catch (_) {
                // Retry once after brief BLE wake delay (printer may be waking from standby)
                if (typeof dev.watchAdvertisements === 'function') {
                  try {
                    const ac = new AbortController();
                    const wt = setTimeout(() => ac.abort(), 1600);
                    await dev.watchAdvertisements({ signal: ac.signal }).catch(() => {});
                    clearTimeout(wt);
                  } catch (_) {}
                }
                await new Promise(r => setTimeout(r, 250));
                try {
                  await attachBleDeviceGatt(dev);
                  return { ok: true, mode: 'ble', port: 'Web Bluetooth (BLE)', name: dev.name || wantName };
                } catch (_) {}
              }
            }
          }
        }
      } catch (_) {}
      return { ok: false, mode: '', port: '', name: wantName };
    })().finally(() => { _btReconnectingPromise = null; });
    return _btReconnectingPromise;
  }

  async function ensureBluetoothTargetReady(explicitName = '', explicitPort = '', allowPickerPrompt = true) {
    const tgt = resolveActiveBtTarget(explicitName, explicitPort);
    // Try 100% silent zero-popup reconnect first (Android SPP -> Windows Paired BT COM -> Chrome BLE getDevices)
    const silent = await trySilentReconnectBluetooth(tgt.name, tgt.port);
    if (silent && silent.ok) {
      return { ok: true, name: silent.name || tgt.name, port: silent.port || tgt.port, mode: silent.mode };
    }
    if (!allowPickerPrompt) return { ok: false, name: tgt.name, port: tgt.port, mode: '' };
    const paired = await connectBluetoothPrinter({ forcePicker: true });
    if (!paired) return { ok: false, name: tgt.name, port: tgt.port, mode: '' };
    const after = resolveActiveBtTarget(explicitName || _btDevice?.name || '', explicitPort);
    return { ok: true, name: _btDevice?.name || after.name, port: after.port, mode: 'ble' };
  }

  let _btSendQueue = Promise.resolve();
  async function sendBytesToBluetoothTarget(u8, explicitName, explicitPort) {
    const runTask = async () => {
      let tgt = resolveActiveBtTarget(explicitName, explicitPort);
      const trySendOnce = async (name, port) => {
        // 1. Native Android Classic Bluetooth SPP (MAC address AA:BB:CC:DD:EE:FF)
        if (hasNativeAndroidBt() && /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(port || '').trim())) {
          return await printRawNativeAndroidBt(port.trim(), u8);
        }
        // 2. Windows Helper Bluetooth Serial COM port (COMx)
        if (/^COM\d{1,3}$/i.test(String(port || '').trim())) {
          return await printRawWindowsBtCom(port.trim().toUpperCase(), u8);
        }
        // 3. Chrome Web Bluetooth BLE: continuous ~4.6 KB/s byte-clock streaming + PDBT33F ff03 [01 01] credit window so motor NEVER stutters & FIFO NEVER overflows!
        if (_btChar && _btDevice?.gatt?.connected) {
          const canNoResp = !!_btChar.properties.writeWithoutResponse;
          const useNoResp = canNoResp;
          const hasFlowChar = !_btFlowStatusOnly && !!(_btFlowChar || _btFlowNotifyActive);
          let chunkSz = useNoResp ? (hasFlowChar ? 20 : 120) : 128;
          _btFlowInFlight = 0;
          _btFlowCreditSeen = false;
          let flowWaitOn = hasFlowChar;
          let retryLeft = 2;
          const nowClock = () => (typeof performance !== 'undefined' && typeof performance.now === 'function') ? performance.now() : Date.now();
          const txStartAt = nowClock();
          const warmCushion = 240;
          let bytesSent = 0;
          for (let off = 0; off < u8.length;) {
            if (useNoResp && flowWaitOn && _btFlowInFlight >= 8) {
              const timedOut = await new Promise(resolve => {
                let done = false;
                const t = setTimeout(() => { if (!done) { done = true; resolve(true); } }, 160);
                _btFlowWaiters.push(() => { if (!done) { done = true; clearTimeout(t); resolve(false); } });
              });
              if (timedOut) {
                if (!_btFlowCreditSeen) {
                  // No ff03 credits emitted on this printer: remember status-only mode & use smooth clock-paced streaming
                  flowWaitOn = false;
                  _btFlowStatusOnly = true;
                  _btFlowNotifyActive = false;
                  _btFlowInFlight = 0;
                } else {
                  // Credit printer experienced one delayed notify: recover window smoothly without disabling ff03!
                  _btFlowInFlight = Math.max(0, _btFlowInFlight - 4);
                }
              }
            }
            const slice = u8.slice(off, Math.min(off + chunkSz, u8.length));
            try {
              if (useNoResp) {
                if (flowWaitOn) _btFlowInFlight++;
                await _btChar.writeValueWithoutResponse(slice);
              } else {
                await _btChar.writeValue(slice);
              }
              off += slice.length;
              bytesSent += slice.length;
              retryLeft = 2;
            } catch (writeErr) {
              if (useNoResp && flowWaitOn) _btFlowInFlight = Math.max(0, _btFlowInFlight - 1);
              if (chunkSz > 20) {
                chunkSz = chunkSz > 64 ? 64 : 20;
                await new Promise(r => setTimeout(r, 25));
                continue;
              }
              if (retryLeft > 0) {
                retryLeft--;
                await new Promise(r => setTimeout(r, 28));
                continue;
              }
              throw writeErr;
            }
            if (off < u8.length) {
              const targetBps = (_btFlowCreditSeen || flowWaitOn) ? 4.6 : 4.0;
              if (bytesSent > warmCushion) {
                const dueMs = txStartAt + (bytesSent - warmCushion) / targetBps;
                const sleepMs = Math.floor(dueMs - nowClock());
                if (sleepMs >= 4) {
                  await new Promise(r => setTimeout(r, Math.min(20, sleepMs)));
                }
              }
            }
          }
          await new Promise(r => setTimeout(r, 340));
          return { ok: true, message: 'Printed via Web Bluetooth (' + (_btDevice.name || 'BLE') + ')' };
        }
        return null;
      };

      try {
        const first = await trySendOnce(tgt.name, tgt.port);
        if (first) return first;
      } catch (_) {
        _btChar = null;
      }

      // Seamless silent auto-reconnect (zero pairing dialog!) then send
      const rec = await trySilentReconnectBluetooth(tgt.name, tgt.port);
      if (rec && rec.ok) {
        try {
          const retry = await trySendOnce(rec.name || tgt.name, rec.port || tgt.port);
          if (retry) return retry;
        } catch (e) {
          return { ok: false, error: String(e?.message || e) };
        }
      }
      return { ok: false, error: 'Bluetooth printer not connected. Pair once in Windows/Phone Bluetooth Settings (recommended) or Settings -> Printer -> Bluetooth.' };
    };
    const jobPromise = _btSendQueue.then(runTask, runTask);
    _btSendQueue = jobPromise.catch(() => {});
    return jobPromise;
  }

  async function connectBluetoothPrinter(opts = {}) {
    if (hasNativeAndroidBt()) {
      if (!window.GoldleafBluetooth.hasPermission()) {
        window.GoldleafBluetooth.requestPermissions();
        notify('Grant Nearby Devices permission, then tap Scan Bluetooth again.');
        return false;
      }
      if (!window.GoldleafBluetooth.isEnabled()) {
        window.GoldleafBluetooth.openBluetoothSettings();
        notify('Turn ON Bluetooth and pair your printer (e.g. Seznik LD0801), then return to Goldleaf.');
        return false;
      }
      window.GoldleafBluetooth.startDiscovery();
      return true;
    }
    // Unless user explicitly clicked "Scan & Pair New Printer", try seamless silent reconnect first (Windows BT COM / Chrome getDevices)!
    if (!opts?.forcePicker) {
      const silent = await trySilentReconnectBluetooth();
      if (silent && silent.ok) {
        if (!opts?.silent) notify('Bluetooth Auto-Connected: ' + (silent.name || silent.port || 'Thermal Printer'));
        return true;
      }
    }
    if (!navigator.bluetooth) {
      notify('Direct Web Bluetooth requires Chrome. Pair your printer in Windows Bluetooth Settings + run Goldleaf Print Helper for zero-popup printing.', { forceModal: true, tone: 'danger' });
      return false;
    }
    try {
      const device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BT_SERVICE_UUIDS });
      await attachBleDeviceGatt(device);
      notify('Bluetooth Connected (Auto-Reconnect Saved): ' + (device.name || 'Thermal Printer'));
      return true;
    } catch (err) {
      if (!/cancel/i.test(String(err?.message || ''))) {
        notify('Bluetooth connect failed: ' + String(err?.message || err), { forceModal: true, tone: 'danger' });
      }
      return false;
    }
  }

  function resolveActiveReceiptBtTarget(widthMm, explicitName, explicitPort) {
    const pref = getDevicePrinterPref();
    const sizeRoutes = pref?.sizeRoutes || {};
    const szKey = widthMm <= 60 ? '58mm' : '80mm';
    const altKey = widthMm <= 60 ? '80mm' : '58mm';
    const receiptRoute = (explicitName && Object.values(sizeRoutes).find(r => r && r.channel === 'bluetooth' && r.printerName === explicitName))
      || (sizeRoutes[szKey]?.channel === 'bluetooth' ? sizeRoutes[szKey] : null)
      || (sizeRoutes[altKey]?.channel === 'bluetooth' ? sizeRoutes[altKey] : null)
      || Object.entries(sizeRoutes).find(([k, r]) => k !== 'Tag' && r && r.channel === 'bluetooth')?.[1]
      || null;
    const name = explicitName || receiptRoute?.printerName || (_btDevice?.name) || pref?.printerName || '';
    const port = explicitPort || receiptRoute?.port || pref?.port || '';
    return { name, port };
  }
  async function printOverBluetooth(canvas, widthMm = 80, explicitName = '', explicitPort = '') {
    // 80mm / 58mm Receipt & Option A Quotation Bluetooth print ALWAYS uses receipt target & ESC/POS raster (never hijacked by Tag Label DeTong/TSPL config!)
    const tgt = resolveActiveReceiptBtTarget(widthMm, explicitName, explicitPort);
    const nm = String(tgt.name || '').toLowerCase();
    const proto = /zebra|zd\d|zq\d|zpl/.test(nm) ? 'zpl' : (/bixolon|hprt|urovo|cpcl/.test(nm) ? 'cpcl' : 'escpos');
    const dotW = widthMm <= 60 ? 384 : 576;
    const wMm = widthMm <= 60 ? 50 : 72;
    const hMm = Math.max(25, Math.round((canvas.height / Math.max(1, canvas.width)) * wMm));
    const billDark = (typeof pdfConfig === 'function' ? pdfConfig('retail')?.billDesign?.printDarkness : 10) ?? 10;
    const bytes = proto === 'escpos'
      ? buildEscPosBytes(canvas, dotW, true, billDark)
      : buildTagProtocolBytes(proto, canvas, wMm, hMm, { mediaType: 'continuous', darkness: billDark, postPrintMode: 'cut' }, true);
    const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
    return !!res?.ok;
  }

  async function sendToLocalHelper(printer, imageDataUrl, widthMm, driverProfile, forceReprint = false, requireOnline = true, channel = '', extraOpts = null) {
    const nativeTgt = (hasNativeLan() && !lastHelperHttpUp && (channel === 'lan' || channel === 'wifi' || channel === '')) ? extractLanIpPort(printer, '') : null;
    if (nativeTgt) {
      let bytes;
      if (extraOpts?.rawBase64) {
        const bin = atob(String(extraOpts.rawBase64));
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } else {
        const cv = await dataUrlToCanvas(imageDataUrl);
        bytes = buildEscPosBytes(cv, Number(widthMm) === 58 ? 384 : 576, !extraOpts?.isLabel);
      }
      const r = await nativeLanPrintU8(nativeTgt.ip, nativeTgt.port, bytes);
      if (!r || !r.ok) return { offline: true, ok: false, error: (r && (r.error || r.message)) || 'LAN print failed', printer };
      return { ok: true, printer: printer || (nativeTgt.ip + ':' + nativeTgt.port) };
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    try {
      const payload = {
        printer: printer || '',
        driverProfile: driverProfile || 'auto',
        channel: channel || '',
        imageDataUrl,
        widthMm: widthMm || 80,
        cut: !extraOpts?.isLabel,
        forceReprint: !!forceReprint,
        requireOnline: !!requireOnline
      };
      if (extraOpts?.isLabel) {
        payload.isLabel = true;
        if (Number(extraOpts.heightMm) > 0) payload.heightMm = Number(extraOpts.heightMm);
        if (extraOpts.rawBase64) payload.rawBase64 = String(extraOpts.rawBase64);
        if (extraOpts.docName) payload.docName = String(extraOpts.docName);
      }
      const res = await fetch(HELPER + '/print', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: ctl.signal,
        body: JSON.stringify(payload)
      });
      const body = await res.text();
      let result = {};
      try { result = JSON.parse(body || '{}'); } catch (_) {}
      if (result && result.offline) return result;
      if (!res.ok) throw new Error(result.error || body || 'Thermal print helper rejected the print job');
      if (result.ok === false) throw new Error(result.error || 'Thermal print failed');
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  // Proven plain INSERT (no .select().single() RLS traps!) — supports both Thermal Receipts & Exact 1:1 Label Jobs ([GL_LABEL:WxH])!
  async function queueRemotePrint(imageDataUrl, printerName, widthMm, extraOpts = null) {
    const shopId = (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || (typeof session !== 'undefined' ? session?.user?.id : null);
    if (typeof client === 'undefined' || !client || typeof session === 'undefined' || !session || !shopId) {
      throw new Error('Sign in to send print jobs to your Shop Print Station.');
    }
    let cleanPrinter = String(printerName || '').trim();
    if (extraOpts?.isLabel) {
      const lw = Number(extraOpts.widthMm || widthMm || 50).toFixed(1).replace(/\.0$/, '');
      const lh = Number(extraOpts.heightMm || 25).toFixed(1).replace(/\.0$/, '');
      cleanPrinter = (cleanPrinter ? (cleanPrinter + ' ') : '') + '[GL_LABEL:' + lw + 'x' + lh + ']';
    }
    const { error } = await client.from('goldleaf_print_jobs').insert({
      shop_id: shopId,
      printer: cleanPrinter,
      image_data_url: imageDataUrl,
      width_mm: widthMm || 80,
      status: 'pending'
    });
    if (error) throw new Error(error.message || 'Could not queue remote print job.');
    return true;
  }

  const DEVICE_PRINTER_KEY = 'goldleaf_device_active_printer_v1';
  function getDevicePrinterScopeKey() {
    const shopId = (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || 'default';
    const userId = (typeof session !== 'undefined' ? session?.user?.id : window.session?.user?.id) || 'local';
    return DEVICE_PRINTER_KEY + ':' + shopId + ':' + userId;
  }
  function sanitizeSizeRoutes(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    ['80mm', '58mm', 'A4', 'Tag'].forEach(k => {
      const v = raw[k];
      if (v && typeof v === 'object' && v.printerName) {
        out[k] = {
          printerName: String(v.printerName || ''),
          channel: ['usb', 'lan', 'wifi', 'bluetooth'].includes(v.channel) ? v.channel : 'usb',
          connectionType: String(v.connectionType || ''),
          port: String(v.port || ''),
          docs: Array.isArray(v.docs) ? v.docs.map(String) : []
        };
      }
    });
    return out;
  }
  function getDevicePrinterPref() {
    const empty = { channel: 'auto', activeChannel: 'lan', printerName: '', connectionType: '', port: '', widthMm: 0, tagSizePreset: '50x25', tagWidthMm: 50, tagHeightMm: 25, btProtocol: 'auto', sizeRoutesConfigured: false, sizeRoutes: {}, tagLabelConfig: null };
    try {
      const raw = localStorage.getItem(getDevicePrinterScopeKey());
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      return {
        channel: ['auto', 'usb', 'lan', 'wifi', 'bluetooth'].includes(parsed?.channel) ? parsed.channel : 'auto',
        activeChannel: parsed?.activeChannel === '__NONE__'
          ? '__NONE__'
          : (['usb', 'lan', 'wifi', 'bluetooth'].includes(parsed?.activeChannel) ? parsed.activeChannel : (['usb', 'lan', 'wifi', 'bluetooth'].includes(parsed?.channel) ? parsed.channel : 'lan')),
        printerName: String(parsed?.printerName || ''),
        connectionType: String(parsed?.connectionType || ''),
        port: String(parsed?.port || ''),
        widthMm: [58, 80].includes(Number(parsed?.widthMm)) ? Number(parsed.widthMm) : 0,
        tagSizePreset: String(parsed?.tagSizePreset || '50x25'),
        tagWidthMm: Math.max(15, Math.min(100, Number(parsed?.tagWidthMm) || 50)),
        tagHeightMm: Math.max(10, Math.min(100, Number(parsed?.tagHeightMm) || 25)),
        btProtocol: ['auto', 'detong', 'tspl', 'escpos-label', 'cpcl', 'zpl', 'escpos'].includes(parsed?.btProtocol) ? parsed.btProtocol : 'auto',
        sizeRoutesConfigured: !!parsed?.sizeRoutesConfigured,
        sizeRoutes: sanitizeSizeRoutes(parsed?.sizeRoutes),
        tagLabelConfig: (parsed?.tagLabelConfig && typeof parsed.tagLabelConfig === 'object') ? parsed.tagLabelConfig : null
      };
    } catch (_) {
      return empty;
    }
  }
  function setDevicePrinterPref(pref) {
    try {
      const prev = getDevicePrinterPref();
      const merged = Object.assign({}, prev, pref || {});
      const clean = {
        channel: ['auto', 'usb', 'lan', 'wifi', 'bluetooth'].includes(merged.channel) ? merged.channel : 'auto',
        activeChannel: merged.activeChannel === '__NONE__'
          ? '__NONE__'
          : (['usb', 'lan', 'wifi', 'bluetooth'].includes(merged.activeChannel) ? merged.activeChannel : (['usb', 'lan', 'wifi', 'bluetooth'].includes(merged.channel) ? merged.channel : (prev.activeChannel || 'lan'))),
        printerName: String(merged.printerName || ''),
        connectionType: String(merged.connectionType || ''),
        port: String(merged.port || ''),
        widthMm: [58, 80].includes(Number(merged.widthMm)) ? Number(merged.widthMm) : 0,
        tagSizePreset: String(merged.tagSizePreset || '50x25'),
        tagWidthMm: Math.max(15, Math.min(100, Number(merged.tagWidthMm) || 50)),
        tagHeightMm: Math.max(10, Math.min(100, Number(merged.tagHeightMm) || 25)),
        btProtocol: ['auto', 'detong', 'tspl', 'escpos-label', 'cpcl', 'zpl', 'escpos'].includes(merged.btProtocol) ? merged.btProtocol : 'auto',
        sizeRoutesConfigured: !!merged.sizeRoutesConfigured,
        sizeRoutes: sanitizeSizeRoutes(merged.sizeRoutes !== undefined ? merged.sizeRoutes : prev.sizeRoutes),
        tagLabelConfig: (merged.tagLabelConfig && typeof merged.tagLabelConfig === 'object') ? merged.tagLabelConfig : (prev.tagLabelConfig || null)
      };
      localStorage.setItem(getDevicePrinterScopeKey(), JSON.stringify(clean));
      return clean;
    } catch (_) {
      return { channel: 'auto', activeChannel: 'lan', printerName: '', connectionType: '', port: '', widthMm: 0, tagSizePreset: '50x25', tagWidthMm: 50, tagHeightMm: 25, btProtocol: 'auto', sizeRoutesConfigured: false, sizeRoutes: {}, tagLabelConfig: null };
    }
  }
  async function printRasterOverBluetooth(canvas, dotW, cutAtEnd = true) {
    if (!_btChar || !_btDevice?.gatt?.connected) return false;
    const alignedW = Math.max(128, Math.floor(dotW / 8) * 8);
    const dotH = Math.max(1, Math.round(canvas.height * (alignedW / canvas.width)));
    const tmp = document.createElement('canvas');
    tmp.width = alignedW; tmp.height = dotH;
    const ctx = tmp.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, alignedW, dotH);
    ctx.drawImage(canvas, 0, 0, alignedW, dotH);
    const img = ctx.getImageData(0, 0, alignedW, dotH).data;
    const rowBytes = alignedW / 8;
    const header = [0x1B, 0x40, 0x1D, 0x76, 0x30, 0x00, rowBytes & 0xFF, (rowBytes >> 8) & 0xFF, dotH & 0xFF, (dotH >> 8) & 0xFF];
    const footer = cutAtEnd ? [0x0A, 0x0A, 0x1D, 0x56, 0x42, 0x00] : [0x0A, 0x0A];
    const raster = new Uint8Array(header.length + rowBytes * dotH + footer.length);
    raster.set(header, 0);
    let ptr = header.length;
    for (let y = 0; y < dotH; y++) {
      for (let bx = 0; bx < rowBytes; bx++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const idx = (y * alignedW + bx * 8 + bit) * 4;
          const luma = (299 * img[idx] + 587 * img[idx + 1] + 114 * img[idx + 2]) / 1000;
          if (luma < 185) byte |= (0x80 >> bit);
        }
        raster[ptr++] = byte;
      }
    }
    raster.set(footer, ptr);
    const CHUNK = 128;
    for (let off = 0; off < raster.length; off += CHUNK) {
      const slice = raster.slice(off, off + CHUNK);
      if (_btChar.properties.writeWithoutResponse) await _btChar.writeValueWithoutResponse(slice);
      else await _btChar.writeValue(slice);
    }
    return true;
  }
  // Pure-JS Code128B 1D Barcode patterns (0..106) for crisp thermal barcode printing with zero external deps
  const CODE128_PATTERNS = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131','211412','211214','211232','2331112'
  ];
  function sanitizeElementLayout(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).slice(0, 34).forEach(k => {
      const v = raw[k];
      if (!v || typeof v !== 'object') return;
      if (k === '_headerLine') {
        out._headerLine = {
          y: Math.max(2, Math.min(90, Number(v.y) || 18)),
          pad: Math.max(0, Math.min(20, Number(v.pad) || 4))
        };
        return;
      }
      out[k] = {
        x: Math.max(0, Math.min(96, Number(v.x) || 0)),
        y: Math.max(0, Math.min(96, Number(v.y) || 0)),
        w: v.w !== undefined ? Math.max(4, Math.min(100, Number(v.w) || 40)) : undefined,
        h: v.h !== undefined ? Math.max(4, Math.min(100, Number(v.h) || 24)) : undefined,
        basePx: v.basePx !== undefined ? Math.max(6, Math.min(180, Math.round(Number(v.basePx) * 10) / 10)) : undefined,
        refW: v.refW !== undefined ? Math.max(60, Math.min(1000, Math.round(Number(v.refW) || 400))) : undefined,
        refH: v.refH !== undefined ? Math.max(40, Math.min(800, Math.round(Number(v.refH) || 200))) : undefined,
        size: v.size !== undefined ? Math.max(50, Math.min(220, Math.round(Number(v.size) || 100))) : 100,
        fontPt: v.fontPt !== undefined && Number(v.fontPt) > 0 ? Math.max(3, Math.min(28, Math.round(Number(v.fontPt) * 2) / 2)) : undefined,
        bold: v.bold !== undefined ? !!v.bold : undefined,
        rot: [0, 90, 180, 270].includes(Number(v.rot)) ? Number(v.rot) : 0,
        fontFamily: v.fontFamily ? String(v.fontFamily).slice(0, 80) : undefined,
        align: ['left', 'center', 'right'].includes(v.align) ? v.align : 'left'
      };
    });
    return out;
  }
  function drawCode128OnCanvas(ctx, rawText, x, y, maxW, barH, align = 'center') {
    const clean = String(rawText || 'GL-TAG').replace(/[^\x20-\x7E]/g, '').slice(0, 24) || 'GL-TAG';
    // Smart Auto Code128B / Code128C: compresses 4+ consecutive digits into double-density pairs so barcodes stay ultra-crisp on narrow 25mm tags!
    const codes = [];
    let mode = 'B';
    let idx = 0;
    const countDigitsAt = (pos) => {
      let c = 0;
      while (pos + c < clean.length && clean[pos + c] >= '0' && clean[pos + c] <= '9') c++;
      return c;
    };
    const startDig = countDigitsAt(0);
    if (startDig >= 4 && (startDig === clean.length || startDig >= 6)) {
      mode = 'C';
      codes.push(105); // Start C
    } else {
      codes.push(104); // Start B
    }
    while (idx < clean.length) {
      if (mode === 'C') {
        const dLeft = countDigitsAt(idx);
        if (dLeft >= 2) {
          codes.push(parseInt(clean.slice(idx, idx + 2), 10));
          idx += 2;
        } else {
          codes.push(100); // Switch to B
          mode = 'B';
        }
      } else {
        const dLeft = countDigitsAt(idx);
        if (dLeft >= 4 && (dLeft % 2 === 0 || idx + dLeft < clean.length)) {
          if (dLeft % 2 === 1) {
            codes.push(clean.charCodeAt(idx) - 32);
            idx += 1;
          }
          codes.push(99); // Switch to C
          mode = 'C';
        } else {
          codes.push(clean.charCodeAt(idx) - 32);
          idx += 1;
        }
      }
    }
    let checksum = codes[0];
    for (let i = 1; i < codes.length; i++) checksum += codes[i] * i;
    codes.push(checksum % 103);
    codes.push(106); // Stop
    const widths = [];
    let totalModules = 0;
    codes.forEach(c => {
      const pat = CODE128_PATTERNS[c] || '212222';
      for (let j = 0; j < pat.length; j++) {
        const w = Number(pat[j]);
        widths.push(w);
        totalModules += w;
      }
    });
    const usableW = Math.max(24, Math.floor(maxW - 4));
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(maxW), Math.ceil(barH));
    if (totalModules <= usableW) {
      const modPx = Math.max(1, Math.floor(usableW / Math.max(1, totalModules)));
      const actualW = totalModules * modPx;
      let curX = align === 'left'
        ? Math.round(x + 2)
        : align === 'right'
          ? Math.round(x + Math.max(2, maxW - actualW - 2))
          : Math.round(x + Math.max(2, (maxW - actualW) / 2));
      ctx.fillStyle = '#000000';
      for (let i = 0; i < widths.length; i++) {
        const wPx = widths[i] * modPx;
        if (i % 2 === 0) ctx.fillRect(curX, Math.round(y), wPx, Math.round(barH));
        curX += wPx;
      }
      ctx.restore();
      return actualW;
    }
    // Overflow guard on narrow 25mm tags: draw full barcode onto offscreen canvas and scale cleanly inside usableW so Stop bars NEVER clip!
    const off = document.createElement('canvas');
    off.width = totalModules;
    off.height = Math.max(8, Math.round(barH));
    const octx = off.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, off.width, off.height);
    octx.fillStyle = '#000000';
    let ox = 0;
    for (let i = 0; i < widths.length; i++) {
      if (i % 2 === 0) octx.fillRect(ox, 0, widths[i], off.height);
      ox += widths[i];
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, Math.round(x + 2), Math.round(y), usableW, Math.round(barH));
    ctx.restore();
    return usableW;
  }
  const CODE39_MAP = {
    '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn',
    'A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn',
    'K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
    'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn','Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','*':'nwnnwnwnn',
    '$':'nwnwnwnnn','/':'nwnwnnnwn','+':'nwnnnwnwn','%':'nnnwnwnwn'
  };
  function drawCode39OnCanvas(ctx, rawText, x, y, maxW, barH, align = 'center') {
    const clean = '*' + String(rawText || 'GLTAG').toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '').slice(0, 18) + '*';
    const widths = [];
    let totalUnits = 0;
    for (let i = 0; i < clean.length; i++) {
      const pat = CODE39_MAP[clean[i]] || CODE39_MAP[' '];
      for (let j = 0; j < pat.length; j++) {
        const u = pat[j] === 'w' ? 3 : 1;
        widths.push({ bar: j % 2 === 0, u });
        totalUnits += u;
      }
      if (i < clean.length - 1) { widths.push({ bar: false, u: 1 }); totalUnits += 1; }
    }
    const usableW = Math.max(24, Math.floor(maxW - 4));
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(maxW), Math.ceil(barH));
    if (totalUnits <= usableW) {
      const modPx = Math.max(1, Math.floor(usableW / Math.max(1, totalUnits)));
      const actualW = totalUnits * modPx;
      let curX = align === 'left' ? Math.round(x + 2) : (align === 'right' ? Math.round(x + Math.max(2, maxW - actualW - 2)) : Math.round(x + Math.max(2, (maxW - actualW) / 2)));
      ctx.fillStyle = '#000000';
      for (let i = 0; i < widths.length; i++) {
        const wPx = widths[i].u * modPx;
        if (widths[i].bar) ctx.fillRect(curX, Math.round(y), wPx, Math.round(barH));
        curX += wPx;
      }
      ctx.restore();
      return actualW;
    }
    const off = document.createElement('canvas');
    off.width = totalUnits;
    off.height = Math.max(8, Math.round(barH));
    const octx = off.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, off.width, off.height);
    octx.fillStyle = '#000000';
    let ox = 0;
    for (let i = 0; i < widths.length; i++) {
      if (widths[i].bar) octx.fillRect(ox, 0, widths[i].u, off.height);
      ox += widths[i].u;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, Math.round(x + 2), Math.round(y), usableW, Math.round(barH));
    ctx.restore();
    return usableW;
  }
  function draw1dBarcodeOnCanvas(ctx, rawText, x, y, maxW, barH, align = 'center', sym = 'code128') {
    if (sym === 'code39') return drawCode39OnCanvas(ctx, rawText, x, y, maxW, barH, align);
    return drawCode128OnCanvas(ctx, rawText, x, y, maxW, barH, align);
  }
  const GL_QR_STYLES = ['square', 'rounded', 'dots', 'classy', 'diamond', 'star', 'bars-v', 'bars-h', 'framed', 'micro-dots'];
  function drawQrDirectOnCanvas(ctx, text, x, y, sizePx, eccLevel = 'M', qrThickness = 0, qrStyle = 'square') {
    if (!text || typeof window.QRCode !== 'function') return null;
    try {
      const cl = window.QRCode.CorrectLevel;
      const lvl = eccLevel === 'L' ? cl.L : (eccLevel === 'H' ? cl.H : cl.M);
      const thick = Math.max(-2, Math.min(2, Math.round(Number(qrThickness) || 0)));
      const style = GL_QR_STYLES.includes(qrStyle) ? qrStyle : 'square';
      const dummy = document.createElement('div');
      const qr = new window.QRCode(dummy, {
        text: String(text).trim(),
        width: sizePx,
        height: sizePx,
        colorDark: '#000000',
        colorLight: '#ffffff',
        correctLevel: lvl
      });
      const model = qr && qr._oQRCode;
      if (model) {
        const count = model.getModuleCount();
        // FULL-BOX CRISP QR with independent Light (-2/-1) <-> Standard (0) <-> Bold/Thick (+1/+2) weight & 10 Pro QR Design Styles!
        const framePad = style === 'framed' ? Math.max(3, Math.round(sizePx * 0.055)) : 0;
        const innerMax = Math.max(count, Math.floor(sizePx) - 2 - framePad * 2);
        const modPx = Math.floor(innerMax / count);
        ctx.save();
        ctx.beginPath();
        ctx.rect(Math.floor(x), Math.floor(y), Math.ceil(sizePx), Math.ceil(sizePx));
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(sizePx), Math.ceil(sizePx));
        const inkColor = thick === -2 ? '#27272a' : (thick === -1 ? '#18181b' : '#000000');
        ctx.fillStyle = inkColor;
        const useInt = modPx >= 1 && (count * modPx) >= innerMax * 0.84;
        const qrPx = useInt ? (count * modPx) : innerMax;
        const cellSz = useInt ? modPx : (innerMax / count);
        const drawnX = Math.floor(x + (sizePx - qrPx) / 2);
        const drawnY = Math.floor(y + (sizePx - qrPx) / 2);
        const drawnW = qrPx;
        const isFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= count - 7) || (r >= count - 7 && c < 7);
        const isDarkAt = (r, c) => (r >= 0 && r < count && c >= 0 && c < count) ? !!model.isDark(r, c) : false;
        const fillRoundRect = (rx, ry, rw, rh, rads) => {
          const [tl, tr, br, bl] = Array.isArray(rads) ? rads : [rads, rads, rads, rads];
          const maxR = Math.min(rw, rh) / 2;
          const rTL = Math.min(maxR, Math.max(0, tl));
          const rTR = Math.min(maxR, Math.max(0, tr));
          const rBR = Math.min(maxR, Math.max(0, br));
          const rBL = Math.min(maxR, Math.max(0, bl));
          ctx.beginPath();
          ctx.moveTo(rx + rTL, ry);
          ctx.lineTo(rx + rw - rTR, ry);
          if (rTR > 0) ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rTR);
          ctx.lineTo(rx + rw, ry + rh - rBR);
          if (rBR > 0) ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rBR, ry + rh);
          ctx.lineTo(rx + rBL, ry + rh);
          if (rBL > 0) ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rBL);
          ctx.lineTo(rx, ry + rTL);
          if (rTL > 0) ctx.quadraticCurveTo(rx, ry, rx + rTL, ry);
          ctx.closePath();
          ctx.fill();
        };
        const drawCell = (cx0, cy0, cw, ch, r, c) => {
          let nx = cx0, ny = cy0, nw = cw, nh = ch;
          if (thick !== 0 && !(thick < 0 && cw <= 1.2)) {
            const delta = thick < 0
              ? -Math.min(Math.min(cw, ch) * (isFinder(r, c) ? 0.12 : 0.24), Math.abs(thick) * 0.32)
              : Math.min(Math.min(cw, ch) * 0.16, thick * 0.26);
            nx = cx0 - delta;
            ny = cy0 - delta;
            nw = Math.max(1, cw + delta * 2);
            nh = Math.max(1, ch + delta * 2);
          }
          if (style === 'square' || style === 'framed' || Math.min(nw, nh) < 1.15) {
            ctx.fillRect(nx, ny, nw, nh);
            return;
          }
          if (style === 'dots') {
            const rad = Math.max(0.75, Math.min(nw, nh) * 0.43);
            ctx.beginPath();
            ctx.arc(nx + nw / 2, ny + nh / 2, rad, 0, Math.PI * 2);
            ctx.fill();
            return;
          }
          if (style === 'micro-dots') {
            const rad = Math.max(0.65, Math.min(nw, nh) * 0.35);
            ctx.beginPath();
            ctx.arc(nx + nw / 2, ny + nh / 2, rad, 0, Math.PI * 2);
            ctx.fill();
            return;
          }
          if (style === 'diamond') {
            const mx = nx + nw / 2, my = ny + nh / 2;
            const rx = nw * 0.52, ry = nh * 0.52;
            ctx.beginPath();
            ctx.moveTo(mx, my - ry);
            ctx.lineTo(mx + rx, my);
            ctx.lineTo(mx, my + ry);
            ctx.lineTo(mx - rx, my);
            ctx.closePath();
            ctx.fill();
            return;
          }
          if (style === 'star') {
            const mx = nx + nw / 2, my = ny + nh / 2;
            const rOut = Math.min(nw, nh) * 0.52;
            const rIn = rOut * 0.54;
            ctx.beginPath();
            for (let k = 0; k < 8; k++) {
              const ang = (k * Math.PI) / 4;
              const rr = (k % 2 === 0) ? rOut : rIn;
              const px = mx + Math.cos(ang) * rr;
              const py = my + Math.sin(ang) * rr;
              if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            return;
          }
          if (style === 'bars-v') {
            const up = isDarkAt(r - 1, c), dn = isDarkAt(r + 1, c);
            const insetX = nw * 0.08;
            const rad = (nw - insetX * 2) * 0.48;
            fillRoundRect(nx + insetX, ny, Math.max(1, nw - insetX * 2), nh, [
              !up ? rad : 0, !up ? rad : 0, !dn ? rad : 0, !dn ? rad : 0
            ]);
            return;
          }
          if (style === 'bars-h') {
            const lt = isDarkAt(r, c - 1), rt = isDarkAt(r, c + 1);
            const insetY = nh * 0.08;
            const rad = (nh - insetY * 2) * 0.48;
            fillRoundRect(nx, ny + insetY, nw, Math.max(1, nh - insetY * 2), [
              !lt ? rad : 0, !rt ? rad : 0, !rt ? rad : 0, !lt ? rad : 0
            ]);
            return;
          }
          if (style === 'classy') {
            // Soft Eye (Leaf / Diagonal Classy): sharp opposite corners + smooth top-left / bottom-right petals
            const up = isDarkAt(r - 1, c), dn = isDarkAt(r + 1, c), lt = isDarkAt(r, c - 1), rt = isDarkAt(r, c + 1);
            const lr = Math.min(nw, nh) * 0.46;
            fillRoundRect(nx, ny, nw, nh, [
              (!up && !lt) ? lr : 0,
              0,
              (!dn && !rt) ? lr : 0,
              0
            ]);
            return;
          }
          // Connected Curved ('rounded'): round ALL exposed outer corners so adjacent dark blocks fuse smoothly into organic curves!
          const up = isDarkAt(r - 1, c), dn = isDarkAt(r + 1, c), lt = isDarkAt(r, c - 1), rt = isDarkAt(r, c + 1);
          const cr = Math.min(nw, nh) * 0.48;
          fillRoundRect(nx, ny, nw, nh, [
            (!up && !lt) ? cr : 0,
            (!up && !rt) ? cr : 0,
            (!dn && !rt) ? cr : 0,
            (!dn && !lt) ? cr : 0
          ]);
        };
        const curvedFinders = style !== 'square' && style !== 'framed' && cellSz >= 1.15;
        if (useInt) {
          for (let r = 0; r < count; r++) {
            for (let c = 0; c < count; c++) {
              if (curvedFinders && isFinder(r, c)) continue;
              if (model.isDark(r, c)) {
                drawCell(drawnX + c * modPx, drawnY + r * modPx, modPx, modPx, r, c);
              }
            }
          }
        } else {
          for (let r = 0; r < count; r++) {
            const ry0 = Math.round(drawnY + r * cellSz);
            const ry1 = Math.round(drawnY + (r + 1) * cellSz);
            const rh = Math.max(1, ry1 - ry0);
            for (let c = 0; c < count; c++) {
              if (curvedFinders && isFinder(r, c)) continue;
              if (model.isDark(r, c)) {
                const rx0 = Math.round(drawnX + c * cellSz);
                const rx1 = Math.round(drawnX + (c + 1) * cellSz);
                drawCell(rx0, ry0, Math.max(1, rx1 - rx0), rh, r, c);
              }
            }
          }
        }
        if (curvedFinders) {
          // Draw crisp styled 7x7 outer finder frames & 3x3 inner eyes matching each QR design!
          const finders = [[0, 0], [0, count - 7], [count - 7, 0]];
          const ringW = 7 * cellSz;
          const midW = 5 * cellSz;
          const eyeW = 3 * cellSz;
          for (let fi = 0; fi < finders.length; fi++) {
            const fx = drawnX + finders[fi][1] * cellSz;
            const fy = drawnY + finders[fi][0] * cellSz;
            if (style === 'classy') {
              const lOut = cellSz * 2.5, lMid = cellSz * 1.65, lEye = cellSz * 1.35;
              ctx.fillStyle = inkColor;
              fillRoundRect(fx, fy, ringW, ringW, [lOut, 0, lOut, 0]);
              ctx.fillStyle = '#ffffff';
              fillRoundRect(fx + cellSz, fy + cellSz, midW, midW, [lMid, 0, lMid, 0]);
              ctx.fillStyle = inkColor;
              fillRoundRect(fx + 2 * cellSz, fy + 2 * cellSz, eyeW, eyeW, [lEye, 0, lEye, 0]);
            } else if (style === 'dots' || style === 'micro-dots' || style === 'star') {
              const rOut = style === 'micro-dots' ? ringW / 2 : cellSz * 2.65;
              const rMid = style === 'micro-dots' ? midW / 2 : cellSz * 1.85;
              ctx.fillStyle = inkColor;
              fillRoundRect(fx, fy, ringW, ringW, rOut);
              ctx.fillStyle = '#ffffff';
              fillRoundRect(fx + cellSz, fy + cellSz, midW, midW, rMid);
              ctx.fillStyle = inkColor;
              ctx.beginPath();
              ctx.arc(fx + ringW / 2, fy + ringW / 2, eyeW / 2, 0, Math.PI * 2);
              ctx.fill();
            } else if (style === 'diamond') {
              const rOut = cellSz * 1.1, rMid = cellSz * 0.7;
              ctx.fillStyle = inkColor;
              fillRoundRect(fx, fy, ringW, ringW, rOut);
              ctx.fillStyle = '#ffffff';
              fillRoundRect(fx + cellSz, fy + cellSz, midW, midW, rMid);
              ctx.fillStyle = inkColor;
              const ecx = fx + ringW / 2, ecy = fy + ringW / 2, er = eyeW * 0.56;
              ctx.beginPath();
              ctx.moveTo(ecx, ecy - er); ctx.lineTo(ecx + er, ecy); ctx.lineTo(ecx, ecy + er); ctx.lineTo(ecx - er, ecy);
              ctx.closePath(); ctx.fill();
            } else {
              const rOut = cellSz * 2.15, rMid = cellSz * 1.4, rEye = cellSz * 1.05;
              ctx.fillStyle = inkColor;
              fillRoundRect(fx, fy, ringW, ringW, rOut);
              ctx.fillStyle = '#ffffff';
              fillRoundRect(fx + cellSz, fy + cellSz, midW, midW, rMid);
              ctx.fillStyle = inkColor;
              fillRoundRect(fx + 2 * cellSz, fy + 2 * cellSz, eyeW, eyeW, rEye);
            }
          }
        }
        if (style === 'framed') {
          // Clean jewellery border frame with bold corner brackets around the QR
          const bw = Math.max(1.2, sizePx * 0.018);
          const inset = Math.max(1, Math.floor(bw));
          const fw = Math.ceil(sizePx) - inset * 2;
          const fh = Math.ceil(sizePx) - inset * 2;
          ctx.strokeStyle = inkColor;
          ctx.lineWidth = bw;
          ctx.strokeRect(Math.floor(x) + inset, Math.floor(y) + inset, fw, fh);
          const arm = Math.max(5, Math.round(sizePx * 0.14));
          ctx.lineWidth = Math.max(2, bw * 1.8);
          const x0 = Math.floor(x) + inset, y0 = Math.floor(y) + inset, x1 = x0 + fw, y1 = y0 + fh;
          ctx.beginPath();
          ctx.moveTo(x0, y0 + arm); ctx.lineTo(x0, y0); ctx.lineTo(x0 + arm, y0);
          ctx.moveTo(x1 - arm, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + arm);
          ctx.moveTo(x0, y1 - arm); ctx.lineTo(x0, y1); ctx.lineTo(x0 + arm, y1);
          ctx.moveTo(x1 - arm, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - arm);
          ctx.stroke();
        }
        ctx.restore();
        return { x: drawnX, y: drawnY, w: drawnW, h: drawnW };
      }
      const qCan = dummy.querySelector('canvas');
      if (qCan) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(qCan, x, y, sizePx, sizePx);
        ctx.restore();
        return { x: Math.floor(x), y: Math.floor(y), w: Math.ceil(sizePx), h: Math.ceil(sizePx) };
      }
    } catch (_) {}
    return null;
  }
  window.glDrawStyledQrOnCanvas = drawQrDirectOnCanvas;
  function buildTagTextLines(t, cfg) {
    const f = cfg.fields || {};
    const pf = (cfg.respectProductPrintFlags !== false && typeof window.glGetProductPrintFlags === 'function')
      ? window.glGetProductPrintFlags(t)
      : {};
    const lines = [];
    // Only inject dummy placeholder values on the synthetic fallback sample (NEVER on real stock tags!) -> 100% WYSIWYG Preview == Print!
    const isDummy = !!t._isDummySample;
    const isSil = t.metalType === 'Silver' || /silver/i.test(String(t.product || ''));
    const tx = s => cfg.uppercase ? String(s || '').toUpperCase() : String(s || '');
    const pGw = cfg.prefixGw !== undefined ? cfg.prefixGw : 'GW:';
    const pNw = cfg.prefixNw !== undefined ? cfg.prefixNw : 'NW:';
    const pHuid = cfg.prefixHuid !== undefined ? cfg.prefixHuid : 'HUID:';
    const pSize = cfg.prefixSize !== undefined ? cfg.prefixSize : 'Sz:';
    if (f.product) {
      const nm = String(t.printName || pf.tagPrintName || t.product || 'Jewellery').trim();
      if (nm) lines.push({ text: tx(nm), bold: true, lg: true, sep: '', parts: [{ id: 'product', text: tx(nm) }] });
    }
    const wtParts = [];
    if (f.grossWeight && !pf.hideWeight) wtParts.push({ id: 'grossWeight', text: tx(pGw + (Number(t.grossWeight) || 0).toFixed(3) + 'g') });
    if (f.netWeight && !pf.hideWeight) wtParts.push({ id: 'netWeight', text: tx(pNw + (Number(t.netWeight ?? t.grossWeight) || 0).toFixed(3) + 'g') });
    if (wtParts.length) {
      if ((Number(cfg.columns) > 1 || Number(cfg.widthMm) <= 34) && wtParts.length > 1) {
        wtParts.forEach(wp => lines.push({ text: wp.text, bold: true, sep: '', parts: [wp] }));
      } else {
        lines.push({ text: wtParts.map(p => p.text).join('  '), bold: true, sep: '  ', parts: wtParts });
      }
    }
    const extraWt = [];
    if (f.lessWeight && !pf.hideWeight && (Number(t.lessWeight) > 0 || isDummy)) extraWt.push({ id: 'lessWeight', text: tx('LW:' + (Number(t.lessWeight) || 0.15).toFixed(3) + 'g') });
    if (f.wastage && !pf.hideWastage && !pf.hideVa && (Number(t.wastage) > 0 || isDummy)) extraWt.push({ id: 'wastage', text: tx('VA:' + (Number(t.wastage) || 12) + (t.wastageMode === 'grams' ? 'g' : '%')) });
    if (f.makingCharge && !pf.hideMc && (Number(t.makingRate) > 0 || isDummy)) extraWt.push({ id: 'makingCharge', text: tx('MC:' + Math.round(Number(t.makingRate) || 450)) });
    if (extraWt.length) lines.push({ text: extraWt.map(p => p.text).join(' '), bold: false, sep: ' ', parts: extraWt });
    const meta = [];
    if (f.metalPurity) meta.push({ id: 'metalPurity', text: tx((t.metalType || 'Gold') + (isSil ? '' : (' ' + (Number(t.purity) || 91.6) + '%'))) });
    if (f.pieces && (Number(t.pieces) > 0 || isDummy)) meta.push({ id: 'pieces', text: tx((Number(t.pieces) || 1) + 'pc') });
    const szVal = String(t.size ?? t.productSize ?? '').trim();
    if (f.size && (szVal || isDummy || t._isPreviewSample)) meta.push({ id: 'size', text: tx((pSize ? pSize : '') + (szVal || '14')) });
    if (meta.length) lines.push({ text: meta.map(p => p.text).join(' · '), bold: false, sep: ' · ', parts: meta });
    if (f.huid && (t.huid || isDummy)) {
      const ht = tx(pHuid + String(t.huid || 'AB12CD').trim());
      lines.push({ text: ht, bold: true, sep: '', parts: [{ id: 'huid', text: ht }] });
    }
    const chargeParts = [];
    if (f.stoneCharge && !pf.hideOtherCharges && (Number(t.stoneCharge) > 0 || isDummy)) chargeParts.push({ id: 'stoneCharge', text: tx('Stn:Rs.' + Math.round(Number(t.stoneCharge) || 1200)) });
    if (f.otherCharges && !pf.hideOtherCharges && (Number(t.otherCharges || t.otherAmount) > 0 || isDummy)) chargeParts.push({ id: 'otherCharges', text: tx('Oth:Rs.' + Math.round(Number(t.otherCharges || t.otherAmount) || 500)) });
    if (f.valueAdded && !pf.hideVa && !pf.hideWastage) {
      const vaAmtRaw = t.wastageMode === 'grams'
        ? (Number(t.wastage) || 0) * (Number(t.rate) || 0)
        : (Number(t.netWeight ?? t.grossWeight ?? 0) * (Number(t.wastage) || 0) / 100) * (Number(t.rate) || 0);
      if (vaAmtRaw > 0 || isDummy) chargeParts.push({ id: 'valueAdded', text: tx('VA:Rs.' + Math.round(vaAmtRaw || 3500)) });
    }
    if (chargeParts.length) lines.push({ text: chargeParts.map(p => p.text).join(' · '), bold: false, sep: ' · ', parts: chargeParts });
    const priceParts = [];
    if (f.rate && !pf.hideRate && (Number(t.rate) > 0 || isDummy)) priceParts.push({ id: 'rate', text: tx('Rs.' + Math.round(Number(t.rate) || 7850) + '/g') });
    if (f.totalAmount && (Number(t.totalAmount) > 0 || isDummy)) priceParts.push({ id: 'totalAmount', text: tx('Amt:Rs.' + Math.round(Number(t.totalAmount) || 36800)) });
    if (priceParts.length) lines.push({ text: priceParts.map(p => p.text).join(' · '), bold: true, isTotal: true, sep: ' · ', parts: priceParts });
    const misc = [];
    if (f.model && !pf.hideModel && (t.model || t.reference1 || isDummy)) misc.push({ id: 'model', text: tx(String(t.model || t.reference1 || 'MOD-01').trim()) });
    if (f.location && (t.counter || t.tray || t.location || isDummy)) misc.push({ id: 'location', text: tx(String(t.counter || t.tray || t.location || 'C-1').trim()) });
    if (f.tagDate && (t.tagDate || isDummy)) misc.push({ id: 'tagDate', text: tx(String(t.tagDate || new Date().toISOString()).slice(0, 10)) });
    if (misc.length) lines.push({ text: misc.map(p => p.text).join(' · '), bold: false, sep: ' · ', parts: misc });
    if (cfg.footerText) {
      const ft = tx(String(cfg.footerText).trim());
      lines.push({ text: ft, bold: false, sep: '', parts: [{ id: 'footerText', text: ft }] });
    }
    return lines;
  }
  function buildFreeElementList(t, cfg) {
    const f = cfg.fields || {};
    const pf = (cfg.respectProductPrintFlags !== false && typeof window.glGetProductPrintFlags === 'function')
      ? window.glGetProductPrintFlags(t)
      : {};
    const tx = s => cfg.uppercase ? String(s || '').toUpperCase() : String(s || '');
    const isSil = t.metalType === 'Silver' || /silver/i.test(String(t.product || ''));
    const shopRaw = String(cfg.shopShortName || (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_name : window.goldleafContext?.shop_name) || 'GOLDLEAF').trim();
    const tagCode = String(t.tagCode || 'GL-1001').trim();
    const pGw = cfg.prefixGw !== undefined ? cfg.prefixGw : 'GW:';
    const pNw = cfg.prefixNw !== undefined ? cfg.prefixNw : 'NW:';
    const pHuid = cfg.prefixHuid !== undefined ? cfg.prefixHuid : 'HUID:';
    const pSize = cfg.prefixSize !== undefined ? cfg.prefixSize : 'Sz:';
    const isDummy = !!t._isDummySample;
    const cols = Number(cfg.columns) || 1;
    const els = [];
    if (f.shopName) els.push({ id: 'shopName', label: 'Shop Name', kind: 'text', text: shopRaw.toUpperCase(), bold: true, def: { x: 3, y: 4, size: cols > 1 ? 88 : 100, align: 'left' } });
    if (f.tagCode) els.push({ id: 'tagCode', label: 'Tag Code', kind: 'text', text: tx(tagCode), bold: true, def: { x: cols > 1 ? 56 : 64, y: 4, size: cols > 1 ? 88 : 100, align: 'left' } });
    if (cfg.codeType === 'qr' || cfg.codeType === 'both') {
      els.push({ id: 'qr', label: 'QR Code', kind: 'qr', text: tagCode, def: { x: cfg.codePos === 'right' ? (cols > 1 ? 62 : 66) : 3, y: (f.shopName || f.tagCode) ? 24 : 8, w: cols > 1 ? 34 : 30, h: 64, size: cols > 1 ? 92 : 100, align: 'left' } });
    }
    if (cfg.codeType === 'barcode' || cfg.codeType === 'both') {
      els.push({ id: 'barcode', label: '1D Barcode', kind: 'barcode', text: tagCode, def: { x: 4, y: cfg.barcodePos === 'top' ? 20 : 70, w: 92, h: 25, size: 100, align: cfg.barcodeAlign || 'center' } });
    }
    const isPortraitTag = Number(cfg.heightMm || 0) > Number(cfg.widthMm || 0) * 1.22;
    const hasLeftQr = !isPortraitTag && (cfg.codeType === 'qr' || cfg.codeType === 'both') && cfg.codePos !== 'right';
    const qrSaved = cfg.elementLayout?.qr;
    const qrScale = Math.max(0.5, Math.min(1.8, Number(cfg.codeScale || 100) / 100));
    const qrDefW = cols > 1 ? 34 : 30;
    const qrRightPct = hasLeftQr
      ? Math.min(62, (qrSaved ? Number(qrSaved.x ?? 3) : 3) + (qrSaved?.w ? Number(qrSaved.w) : (qrDefW * qrScale)))
      : 0;
    const textX = hasLeftQr ? Math.max(cols > 1 ? 40 : 36, Math.round(qrRightPct + 4)) : 6;
    let curY = (f.shopName || f.tagCode) ? 23 : 6;
    const step = 13;
    const addTxt = (id, label, text, bold, isTotal, reserveSlot = false) => {
      if (!text) return;
      els.push({ id, label, kind: 'text', text: tx(text), bold: !!bold, isTotal: !!isTotal, def: { x: textX, y: Math.min(84, curY), size: isTotal ? (cfg.totalFontScale || 115) : (cols > 1 ? 90 : 100), align: cfg.textAlign || 'left' } });
      curY += step;
    };
    if (f.product) addTxt('product', 'Product Name', String(t.printName || pf.tagPrintName || t.product || 'Jewellery').trim(), true, false, true);
    if (f.grossWeight && !pf.hideWeight) addTxt('grossWeight', 'Gross Weight (GW)', pGw + (Number(t.grossWeight) || 0).toFixed(3) + 'g', true, false, true);
    if (f.netWeight && !pf.hideWeight) addTxt('netWeight', 'Net Weight (NW)', pNw + (Number(t.netWeight ?? t.grossWeight) || 0).toFixed(3) + 'g', true, false, true);
    if (f.lessWeight && !pf.hideWeight) addTxt('lessWeight', 'Less Wt', (Number(t.lessWeight) > 0 || isDummy) ? ('LW:' + (Number(t.lessWeight) || 0.15).toFixed(3) + 'g') : '', false, false, true);
    if (f.wastage && !pf.hideWastage && !pf.hideVa) addTxt('wastage', 'Wastage (VA)', (Number(t.wastage) > 0 || isDummy) ? ('VA:' + (Number(t.wastage) || 12) + (t.wastageMode === 'grams' ? 'g' : '%')) : '', false, false, true);
    if (f.makingCharge && !pf.hideMc) addTxt('makingCharge', 'Making Charge', (Number(t.makingRate) > 0 || isDummy) ? ('MC:Rs.' + Math.round(Number(t.makingRate) || 450)) : '', false, false, true);
    if (f.metalPurity) addTxt('metalPurity', 'Metal & Purity', (t.metalType || 'Gold') + (isSil ? '' : (' ' + (Number(t.purity) || 91.6) + '%')), false, false, true);
    if (f.pieces) addTxt('pieces', 'Pieces', (Number(t.pieces) > 0 || isDummy) ? ((Number(t.pieces) || 1) + ' pcs') : '', false, false, true);
    const szVal = String(t.size ?? t.productSize ?? '').trim();
    if (f.size) addTxt('size', 'Size', (szVal || isDummy || t._isPreviewSample) ? ((pSize ? pSize : '') + (szVal || '14')) : '', false, false, true);
    if (f.huid) addTxt('huid', 'HUID Code', (t.huid || isDummy) ? (pHuid + String(t.huid || 'AB12CD').trim()) : '', true, false, true);
    if (f.stoneCharge && !pf.hideOtherCharges) addTxt('stoneCharge', 'Stone Chg', (Number(t.stoneCharge) > 0 || isDummy) ? ('Stn:Rs.' + Math.round(Number(t.stoneCharge) || 1200)) : '', false, false, true);
    if (f.otherCharges && !pf.hideOtherCharges) addTxt('otherCharges', 'Other Charges', (Number(t.otherCharges || t.otherAmount) > 0 || isDummy) ? ('Oth:Rs.' + Math.round(Number(t.otherCharges || t.otherAmount) || 500)) : '', false, false, true);
    if (f.valueAdded && !pf.hideVa && !pf.hideWastage) {
      const vaAmtRaw = t.wastageMode === 'grams'
        ? (Number(t.wastage) || 0) * (Number(t.rate) || 0)
        : (Number(t.netWeight ?? t.grossWeight ?? 0) * (Number(t.wastage) || 0) / 100) * (Number(t.rate) || 0);
      addTxt('valueAdded', 'Value Added', (vaAmtRaw > 0 || isDummy) ? ('VA:Rs.' + Math.round(vaAmtRaw || 3500)) : '', false, false, true);
    }
    if (f.rate && !pf.hideRate) addTxt('rate', 'Rate /g', (Number(t.rate) > 0 || isDummy) ? ('Rs.' + Math.round(Number(t.rate) || 7850) + '/g') : '', true, true, true);
    if (f.totalAmount) addTxt('totalAmount', 'Total Amount', (Number(t.totalAmount) > 0 || isDummy) ? ('Amt:Rs.' + Math.round(Number(t.totalAmount) || 36800)) : '', true, true, true);
    if (f.model && !pf.hideModel) addTxt('model', 'Model / Ref', (t.model || t.reference1 || isDummy) ? String(t.model || t.reference1 || 'MOD-01').trim() : '', false, false, true);
    if (f.location) addTxt('location', 'Counter / Loc', (t.counter || t.tray || t.location || isDummy) ? String(t.counter || t.tray || t.location || 'C-1').trim() : '', false, false, true);
    if (f.tagDate) addTxt('tagDate', 'Tag Date', (t.tagDate || isDummy) ? String(t.tagDate || new Date().toISOString()).slice(0, 10) : '', false, false, true);
    if (cfg.footerText) addTxt('footerText', 'Footer Note', String(cfg.footerText).trim(), false, false);
    return els;
  }

  function renderTagCanvas(item, cfgOverride, skipTransform = false, interactiveMeta = null) {
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), cfgOverride || {}), getDevicePrinterPref());
    const t = item || {};
    const wMm = cfg.widthMm;
    const hMm = cfg.heightMm;
    const dotW = Math.max(80, Math.round(wMm * 8));
    const dotH = Math.max(72, Math.round(hMm * 8));
    const base = document.createElement('canvas');
    base.width = dotW; base.height = dotH;
    const ctx = base.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dotW, dotH);
    const tagDark = Math.max(1, Math.min(15, Math.round(Number(cfg.darkness ?? 10) || 10)));
    const tagInk = tagDark <= 5 ? '#52525b' : (tagDark <= 7 ? '#27272a' : '#000000');
    const tagStrokeW = tagDark >= 11 ? Number(((tagDark - 10) * 0.14).toFixed(2)) : 0;
    const origFillText = ctx.fillText ? ctx.fillText.bind(ctx) : null;
    if (origFillText) {
      ctx.fillText = function (text, x, y, maxW) {
        const prevFill = ctx.fillStyle;
        if (prevFill === '#000000' || prevFill === '#000' || prevFill === 'rgb(0, 0, 0)') ctx.fillStyle = tagInk;
        if (maxW !== undefined) origFillText(text, x, y, maxW);
        else origFillText(text, x, y);
        if (tagStrokeW > 0 && (prevFill === '#000000' || prevFill === '#000' || prevFill === 'rgb(0, 0, 0)')) {
          ctx.save();
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = tagStrokeW;
          if (typeof ctx.strokeText === 'function') {
            if (maxW !== undefined) ctx.strokeText(text, x, y, maxW);
            else ctx.strokeText(text, x, y);
          }
          ctx.restore();
        }
        ctx.fillStyle = prevFill;
      };
    }
    ctx.fillStyle = '#000000';
    ctx.textBaseline = 'top';

    const f = cfg.fields || {};
    const fontFam = cfg.fontFamily || 'Arial, Helvetica, sans-serif';
    const mkFont = (sz, isBold, famOverride) => (cfg.italic ? 'italic ' : '') + ((cfg.boldAll || isBold) ? 'bold ' : '') + sz + 'px ' + (famOverride || fontFam);
    const autoSnap = {};
    const snapEl = (id, xPx, yPx, wPx, hPx, extra) => {
      autoSnap[id] = Object.assign({
        x: Number(Math.max(0, Math.min(96, (xPx / Math.max(1, dotW)) * 100)).toFixed(2)),
        y: Number(Math.max(0, Math.min(96, (yPx / Math.max(1, dotH)) * 100)).toFixed(2)),
        w: Number(Math.max(4, Math.min(100, (wPx / Math.max(1, dotW)) * 100)).toFixed(2)),
        h: Number(Math.max(4, Math.min(100, (hPx / Math.max(1, dotH)) * 100)).toFixed(2)),
        refW: dotW,
        refH: dotH,
        size: 100
      }, extra || {});
    };
    const shopRaw = String(cfg.shopShortName || (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_name : window.goldleafContext?.shop_name) || 'GOLDLEAF').trim();
    const shop = shopRaw.toUpperCase();
    const tagCode = String(t.tagCode || 'GL-1001').trim();
    const scale = (cfg.fontScale || 100) / 100;
    const headScale = (cfg.headerFontScale || 100) / 100;
    const codeScale = (cfg.codeScale || 100) / 100;
    const lineSp = cfg.lineSpacing || 1.15;
    const isDumbbell = !cfg.freeLayout && (cfg.layout === 'dumbbell' || (cfg.layout === 'auto' && (wMm / Math.max(1, hMm)) >= 3.2));
    const lines = buildTagTextLines(t, cfg);
    const fitText = (txt, maxPx) => {
      let s = String(txt || '');
      if (ctx.measureText(s).width <= maxPx) return s;
      while (s.length > 2 && ctx.measureText(s + '..').width > maxPx) s = s.slice(0, -1);
      return s;
    };
    const wrapTextToLines = (txt, maxPx, maxLines = 2) => {
      const s = String(txt || '').trim();
      if (!s || maxPx <= 14 || ctx.measureText(s).width <= maxPx) return [s];
      const words = s.split(/\s+/);
      const out = [];
      let cur = '';
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const test = cur ? (cur + ' ' + w) : w;
        if (ctx.measureText(test).width <= maxPx) {
          cur = test;
        } else {
          if (cur) out.push(cur);
          if (out.length >= maxLines - 1) {
            cur = fitText(words.slice(i).join(' '), maxPx);
            break;
          }
          cur = ctx.measureText(w).width <= maxPx ? w : fitText(w, maxPx);
        }
      }
      if (cur && out.length < maxLines) out.push(cur);
      return out.length ? out : [fitText(s, maxPx)];
    };
    // Smart auto-fit font helper: smoothly scales font down before truncating so NO letters go missing on narrow/multi-column tags!
    const fitFontAndText = (txt, maxPx, wantSz, isBold, famOverride) => {
      const str = String(txt || '');
      let sz = Math.max(6.5, Number(wantSz) || 12);
      ctx.font = mkFont(sz, isBold, famOverride);
      let w = ctx.measureText(str).width;
      if (w > maxPx && maxPx > 14) {
        const minSz = Math.min(sz, 6.5);
        const ratioSz = Math.max(minSz, Math.floor((sz * (maxPx / Math.max(1, w))) * 2) / 2);
        sz = ratioSz;
        ctx.font = mkFont(sz, isBold, famOverride);
        w = ctx.measureText(str).width;
        while (w > maxPx && sz > minSz) {
          sz = Math.max(minSz, sz - 0.5);
          ctx.font = mkFont(sz, isBold, famOverride);
          w = ctx.measureText(str).width;
        }
      }
      const fitted = w <= maxPx ? str : fitText(str, maxPx);
      return { sz, text: fitted, width: Math.ceil(ctx.measureText(fitted).width) };
    };

    // Optional outer border frame + dynamic top/bottom lines — compactly inset on integer dots inside physical head & sticker edges!
    const minDim = Math.min(dotW, dotH);
    const safePadX = Number(cfgOverride?._safePadXPx) > 0 ? Math.round(Number(cfgOverride._safePadXPx)) : (minDim >= 120 ? 5 : 4);
    const safePadY = Number(cfgOverride?._safePadYPx) > 0 ? Math.round(Number(cfgOverride._safePadYPx)) : (dotH <= 144 ? 8 : (minDim >= 120 ? 6 : 5));
    const bLineW = cfg.borderStyle === 'thick' ? 3 : 2;
    const bEdgeX = cfg.exactBorderGap ? 1 : safePadX;
    const bEdgeY = cfg.exactBorderGap ? 1 : safePadY;
    const bInsetX = cfg.borderStyle === 'none' ? 0 : (bEdgeX + bLineW + 3);
    const bInsetY = cfg.borderStyle === 'none' ? 0 : (bEdgeY + bLineW + 2);
    const bInset = cfg.borderStyle === 'none' ? 0 : Math.max(bInsetX, bInsetY);
    if (cfg.borderStyle !== 'none') {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = bLineW;
      const bw = Math.max(12, dotW - bEdgeX * 2 - bLineW);
      const bh = Math.max(12, dotH - bEdgeY * 2 - bLineW);
      const bx0 = bEdgeX + bLineW / 2;
      const by0 = bEdgeY + bLineW / 2;
      if (cfg.borderStyle === 'rounded' && typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(bx0, by0, bw, bh, Math.min(7, Math.round(minDim * 0.08)));
        ctx.stroke();
      } else {
        ctx.strokeRect(bx0, by0, bw, bh);
      }
    }
    const linePadX = Math.max(safePadX, bInsetX);
    if (cfg.topLine) ctx.fillRect(linePadX + 1, Math.max(safePadY, bInsetY) + 1, Math.max(12, dotW - (linePadX + 1) * 2), 2);
    if (cfg.bottomLine) ctx.fillRect(linePadX + 1, dotH - Math.max(safePadY, bInsetY) - 3, Math.max(12, dotW - (linePadX + 1) * 2), 2);

    // Optional 1mm visual Snap Grid (preview only!)
    if (interactiveMeta && interactiveMeta.showGrid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 76, 50, 0.12)';
      ctx.lineWidth = 0.7;
      for (let gx = 8; gx < dotW; gx += 8) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, dotH); ctx.stroke(); }
      for (let gy = 8; gy < dotH; gy += 8) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(dotW, gy); ctx.stroke(); }
      ctx.restore();
    }

    if (cfg.freeLayout) {
      // FREE DRAG & EXACT POSITION MODE: Renders 100% pixel-identical to Auto snapshot (NO double scale, preserves header divider & dumbbell fold!)
      const isFreeDumbbell = cfg.layout === 'dumbbell' || (cfg.layout === 'auto' && (wMm / Math.max(1, hMm)) >= 3.2);
      if (isFreeDumbbell) {
        const printW = Math.round(dotW * 0.68);
        const faceW = Math.floor(printW / 2) - 4;
        ctx.fillStyle = '#000000';
        ctx.fillRect(faceW + 2, 3, 1, dotH - 6);
        if (t._isPreviewSample) {
          ctx.save();
          ctx.fillStyle = 'rgba(148,163,184,0.16)';
          const tailH = Math.max(16, Math.round(dotH * 0.34));
          const tailY = Math.round((dotH - tailH) / 2);
          ctx.fillRect(printW + 2, tailY, dotW - printW - 4, tailH);
          ctx.strokeStyle = '#94a3b8';
          ctx.setLineDash([3, 2]);
          ctx.strokeRect(printW + 2.5, tailY + 0.5, dotW - printW - 5, tailH - 1);
          ctx.fillStyle = '#64748b';
          ctx.font = 'bold 9px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('FOLD TAIL', printW + Math.round((dotW - printW) / 2), Math.max(2, tailY + Math.round((tailH - 10) / 2)));
          ctx.restore();
        }
      }
      const els = buildFreeElementList(t, cfg);
      const savedMap = cfg.elementLayout || {};
      const boxes = [];
      // In Free Drag mode, allow positioning across ALL usable sticker space (only 2 dots anti-clipping guard when border='none', instead of locking 3mm left/right!)
      const fPadX = Math.max(2, bInsetX);
      const fPadY = Math.max(2, bInsetY);
      els.forEach(el => {
        const pos = Object.assign({}, el.def, savedMap[el.id] || {});
        const elRot = [0, 90, 180, 270].includes(Number(pos.rot)) ? Number(pos.rot) : 0;
        const elSwap = elRot === 90 || elRot === 270;
        const px = Math.round((pos.x / 100) * dotW);
        const py = Math.round((pos.y / 100) * dotH);
        const hasBase = pos.basePx !== undefined && pos.basePx !== null && Number(pos.basePx) > 0;
        const globalTextMult = (el.id === 'shopName' || el.id === 'tagCode') ? headScale : scale;
        const elScale = ((pos.size || 100) / 100) * (el.kind === 'text' ? globalTextMult : 1);
        const scaleRatio = Math.min(dotW / Math.max(40, pos.refW || dotW), dotH / Math.max(40, pos.refH || dotH));
        if (el.kind === 'qr') {
          const maxQrW = Math.max(20, Math.round((dotW - fPadX * 2) * 0.96));
          const maxQrH = Math.max(20, dotH - fPadY * 2);
          const maxQr = Math.max(20, Math.min(maxQrW, maxQrH));
          const defQrBase = Math.round(Math.min((dotW - fPadX * 2) * 0.45, maxQrH) * codeScale);
          const scaledBaseQr = hasBase ? Math.round(pos.basePx * scaleRatio) : Math.min(maxQr, defQrBase);
          const sz = Math.max(18, Math.min(maxQr, Math.round(scaledBaseQr * ((pos.size || 100) / 100))));
          const clampedX = Math.max(fPadX, Math.min(dotW - sz - fPadX, px));
          const clampedY = Math.max(fPadY, Math.min(dotH - sz - fPadY, py));
          let qrRect = null;
          if (elRot) {
            ctx.save();
            ctx.translate(clampedX + sz / 2, clampedY + sz / 2);
            ctx.rotate((elRot * Math.PI) / 180);
            qrRect = drawQrDirectOnCanvas(ctx, el.text, -sz / 2, -sz / 2, sz, cfg.qrEcc, cfg.qrThickness, cfg.qrStyle);
            ctx.restore();
          } else {
            qrRect = drawQrDirectOnCanvas(ctx, el.text, clampedX, clampedY, sz, cfg.qrEcc, cfg.qrThickness, cfg.qrStyle);
          }
          const bw = sz;
          const bh = sz;
          const bx = clampedX;
          const by = clampedY;
          boxes.push({ id: el.id, label: el.label, kind: 'qr', x: bx, y: by, w: bw, h: bh, rot: elRot, size: pos.size || 100, basePx: scaledBaseQr, refW: dotW, refH: dotH });
        } else if (el.kind === 'barcode') {
          const rawBw = Math.max(44, Math.min((elSwap ? (dotH - fPadY * 2) : (dotW - fPadX * 2)), Math.round(((pos.w || 88) / 100) * dotW)));
          const scaledBaseBh = hasBase ? Math.round(pos.basePx * scaleRatio) : Math.round(((pos.h || 24) / 100) * dotH);
          const rawBh = Math.max(14, Math.min(Math.max(16, (elSwap ? (dotW - fPadX * 2) : (dotH - fPadY * 2))), Math.round(scaledBaseBh * Math.min(1.8, (pos.size || 100) / 100))));
          const outW = elSwap ? rawBh : rawBw;
          const outH = elSwap ? rawBw : rawBh;
          const bx = Math.max(fPadX, Math.min(dotW - outW - fPadX, px));
          const by = Math.max(fPadY, Math.min(dotH - outH - fPadY, py));
          if (elRot) {
            ctx.save();
            ctx.translate(bx + outW / 2, by + outH / 2);
            ctx.rotate((elRot * Math.PI) / 180);
            draw1dBarcodeOnCanvas(ctx, el.text, -rawBw / 2, -rawBh / 2, rawBw, rawBh, pos.align || cfg.barcodeAlign || 'center', cfg.barcodeType);
            ctx.restore();
          } else {
            draw1dBarcodeOnCanvas(ctx, el.text, bx, by, rawBw, rawBh, pos.align || cfg.barcodeAlign || 'center', cfg.barcodeType);
          }
          boxes.push({ id: el.id, label: el.label, kind: 'barcode', x: bx, y: by, w: outW, h: outH, rot: elRot, size: pos.size || 100, basePx: scaledBaseBh, refW: dotW, refH: dotH });
        } else {
          const scaledBaseF = hasBase ? (pos.basePx * scaleRatio) : Math.max(8, Math.min(22, Math.round(minDim * 0.125)));
          const reqSizePct = Number(pos.size) || 100;
          const explicitPt = Number(pos.fontPt) > 0 ? Math.max(3, Math.min(28, Number(pos.fontPt))) : 0;
          const wantSz = explicitPt > 0
            ? Math.max(6, Math.min(80, Math.round(explicitPt * (203.2 / 72) * 2) / 2))
            : Math.max(6, Math.min(54, Math.round(scaledBaseF * elScale * 2) / 2));
          const isExplicitLarger = reqSizePct > 100 || (explicitPt > 0 && wantSz > scaledBaseF * 1.02);
          const isBold = pos.bold !== undefined ? !!pos.bold : el.bold;
          const activeFam = pos.fontFamily || fontFam;
          ctx.font = mkFont(wantSz, isBold, activeFam);
          const naturalW = Math.ceil(ctx.measureText(el.text).width);
          let cx = Math.max(fPadX, Math.min(dotW - fPadX - 10, px));
          const qrBoxRef = boxes.find(b => b.id === 'qr');
          const bcBoxRef = boxes.find(b => b.id === 'barcode');
          const codeBoxRef = qrBoxRef || bcBoxRef;
          const tcBoxRef = boxes.find(b => b.id === 'tagCode');
          const isBelowCode = !!(codeBoxRef && py >= (codeBoxRef.y + codeBoxRef.h - 3));
          if (!elSwap && isBelowCode && el.id === 'product' && pos.align !== 'right') {
            const anchorLeft = tcBoxRef && tcBoxRef.y < py ? tcBoxRef.x : codeBoxRef.x;
            // Repair stale landscape textX (26%..46%) saved on Portrait/multi-column tags so short names (3MUTHU / SALANGAI) start flush with QR/TagCode left edge!
            if (pos.x >= 26 && pos.x <= 46 && anchorLeft <= dotW * 0.28) {
              cx = Math.max(fPadX, Math.round(anchorLeft));
            }
          }
          if (!elSwap) {
            // Right-aligned fields (like Tag Code on the top-right!) expand leftward smoothly when enlarged so they are NEVER trapped at the right edge!
            if (pos.align === 'right' && isExplicitLarger) {
              const origRight = Math.min(dotW - fPadX, px + Math.max(16, Math.round(((pos.w || 36) / 100) * dotW)));
              cx = Math.max(fPadX, Math.min(cx, origRight - naturalW));
            } else if (pos.align === 'center' && isExplicitLarger) {
              const origCenter = px + Math.round(((pos.w || 40) / 100) * dotW * 0.5);
              cx = Math.max(fPadX, Math.min(cx, Math.round(origCenter - naturalW / 2)));
            }
          }
          let availW = elSwap ? Math.max(18, dotH - fPadY * 2) : Math.max(16, dotW - cx - fPadX);
          if (!elSwap && isExplicitLarger && naturalW > availW && pos.align !== 'right' && pos.align !== 'center') {
            let minAllowedX = fPadX;
            const qrB = boxes.find(b => b.id === 'qr');
            if (qrB && py + wantSz > qrB.y && py < qrB.y + qrB.h && cx >= qrB.x + qrB.w) {
              minAllowedX = Math.max(fPadX, qrB.x + qrB.w + 3);
            }
            const maxAvailWithShift = Math.max(availW, dotW - fPadX - minAllowedX);
            if (maxAvailWithShift > availW) {
              cx = Math.max(minAllowedX, Math.min(cx, dotW - fPadX - Math.min(naturalW, maxAvailWithShift)));
              availW = Math.max(16, dotW - cx - fPadX);
            }
          }
          // Prevent Shop Name from colliding with Tag Code when both sit horizontally on the top header row!
          if (!elSwap && el.id === 'shopName' && f.tagCode) {
            const tcDef = els.find(e2 => e2.id === 'tagCode');
            const tcPosObj = tcDef ? Object.assign({}, tcDef.def, savedMap.tagCode || {}) : null;
            if (tcPosObj && Math.abs((Number(tcPosObj.y) || 0) - (Number(pos.y) || 0)) < 12) {
              const tcPx = Math.round(((Number(tcPosObj.x) || 56) / 100) * dotW);
              if (tcPx > cx + 24) availW = Math.min(availW, tcPx - cx - 4);
            }
          }
          let fSz = wantSz;
          let drawTxt = el.text;
          let drawW = naturalW;
          let useMaxW = undefined;
          let wrappedLines = null;
          if (naturalW > availW) {
            if (cfg.wrapText && el.id !== 'tagCode') {
              ctx.font = mkFont(wantSz, isBold, activeFam);
              wrappedLines = wrapTextToLines(el.text, availW, el.id === 'product' ? 3 : 2);
              drawW = Math.min(availW, Math.max(...wrappedLines.map(ln => Math.ceil(ctx.measureText(ln).width))));
            } else if (isExplicitLarger) {
              // User explicitly enlarged this field (e.g. GW, NW, Tag Code -> 130%/160% or explicit Font pt): preserve FULL requested font height cleanly using horizontal condensing down to 0.55x!
              const minCondenseW = naturalW * 0.55;
              if (minCondenseW > availW) {
                fSz = Math.max(7.5, Math.round(wantSz * (availW / Math.max(1, minCondenseW)) * 2) / 2);
                ctx.font = mkFont(fSz, isBold, activeFam);
              }
              useMaxW = availW;
              drawW = availW;
            } else {
              const fitRes = fitFontAndText(el.text, availW, wantSz, isBold, activeFam);
              fSz = fitRes.sz;
              drawTxt = fitRes.text;
              drawW = fitRes.width;
            }
          }
          const lineStepPx = Math.round(fSz * Math.min(1.15, lineSp));
          const totalBoxH = wrappedLines && wrappedLines.length > 1 ? Math.round(lineStepPx * (wrappedLines.length - 1) + fSz * 1.06) : Math.max(9, Math.round(fSz * 1.06));
          const rawW = Math.max(12, Math.min(availW, drawW));
          const rawH = totalBoxH;
          const outW = elSwap ? rawH : rawW;
          const outH = elSwap ? rawW : rawH;
          cx = Math.max(fPadX, Math.min(dotW - fPadX - outW, cx));
          const cy = Math.max(fPadY, Math.min(dotH - fPadY - outH, py));
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'left';
          if (elRot) {
            ctx.save();
            ctx.translate(cx + outW / 2, cy + outH / 2);
            ctx.rotate((elRot * Math.PI) / 180);
            const lx = -rawW / 2;
            const ly = -rawH / 2;
            if (wrappedLines && wrappedLines.length > 1) {
              wrappedLines.forEach((wl, wi) => {
                ctx.fillText(wl, lx, ly + wi * lineStepPx);
              });
            } else if (useMaxW !== undefined) ctx.fillText(drawTxt, lx, ly, useMaxW);
            else ctx.fillText(drawTxt, lx, ly);
            ctx.restore();
          } else {
            if (wrappedLines && wrappedLines.length > 1) {
              wrappedLines.forEach((wl, wi) => {
                const wy = cy + wi * lineStepPx;
                if (wy + Math.floor(fSz * 0.6) <= dotH - fPadY) ctx.fillText(wl, cx, wy);
              });
            } else if (useMaxW !== undefined) ctx.fillText(drawTxt, cx, cy, useMaxW);
            else ctx.fillText(drawTxt, cx, cy);
          }
          boxes.push({ id: el.id, label: el.label, kind: 'text', x: cx, y: cy, w: outW, h: outH, rot: elRot, size: reqSizePct, fontPt: explicitPt || undefined, fSz, basePx: scaledBaseF, refW: dotW, refH: dotH, fontFamily: pos.fontFamily || '' });
        }
      });
      // Draw header divider line in Free Mode ONLY when Header Line Style is 'line' or 'dashed' (never when 'none'!)
      if (!isFreeDumbbell && (cfg.headerStyle === 'line' || cfg.headerStyle === 'dashed')) {
        const hlMeta = savedMap._headerLine;
        const headBox = boxes.find(b => b.id === 'shopName') || boxes.find(b => b.id === 'tagCode');
        const lineY = hlMeta ? Math.round((hlMeta.y / 100) * dotH) : (headBox ? Math.min(dotH - 6, headBox.y + headBox.h + 2) : 0);
        const hPad = hlMeta ? Number(hlMeta.pad || 4) : (Math.max(3, Math.round(Math.min(dotW, dotH) * 0.032)) + bInset);
        if (lineY > 4 && lineY < dotH - 4) {
          if (cfg.headerStyle === 'line') {
            ctx.fillStyle = '#000000';
            ctx.fillRect(hPad, lineY, dotW - hPad * 2, 1.5);
          } else {
            ctx.save();
            ctx.strokeStyle = '#000000';
            ctx.setLineDash([4, 3]);
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(hPad, lineY + 0.5); ctx.lineTo(dotW - hPad, lineY + 0.5); ctx.stroke();
            ctx.restore();
          }
        }
      }
      if (interactiveMeta && Array.isArray(interactiveMeta.boxes)) {
        interactiveMeta.boxes.length = 0;
        boxes.forEach(b => interactiveMeta.boxes.push(b));
        interactiveMeta.dotW = dotW;
        interactiveMeta.dotH = dotH;
      }
      // Draw live Smart Alignment Guides (cyan dashed lines when dragging snaps to neighbor/center)
      if (interactiveMeta && Array.isArray(interactiveMeta.guides) && interactiveMeta.guides.length) {
        ctx.save();
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 2]);
        interactiveMeta.guides.forEach(g => {
          ctx.beginPath();
          if (g.type === 'v') { ctx.moveTo(g.pos, 0); ctx.lineTo(g.pos, dotH); }
          else { ctx.moveTo(0, g.pos); ctx.lineTo(dotW, g.pos); }
          ctx.stroke();
        });
        ctx.restore();
      }
      // Soft, non-intrusive translucent golden highlighter wash for selected elements (no heavy green box or corner squares obscuring small tag typography!)
      if (interactiveMeta) {
        const selIds = Array.isArray(interactiveMeta.selectedIds) && interactiveMeta.selectedIds.length
          ? interactiveMeta.selectedIds
          : (interactiveMeta.selectedId ? [interactiveMeta.selectedId] : []);
        selIds.forEach((sid) => {
          const sel = boxes.find(b => b.id === sid);
          if (!sel) return;
          ctx.save();
          const rx = Math.max(0, sel.x - 1);
          const ry = Math.max(0, sel.y - 1);
          const rw = Math.min(dotW - rx, Math.max(4, sel.w + 2));
          const rh = Math.min(dotH - ry, Math.max(4, sel.h + 2));
          ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
          ctx.fillRect(rx, ry, rw, rh);
          ctx.restore();
        });
      }
    } else if (isDumbbell) {
      // Jewellery Rat-Tail / Butterfly / Dumbbell Folding Tag: Left ~68% splits into Front + Back Fold Faces; Right ~32% is Non-Adhesive Loop Tail!
      const printW = Math.round(dotW * 0.68);
      const faceW = Math.floor(printW / 2) - 4;
      const pad = 4 + bInset;
      let cy = pad;
      const f1Lines = [];
      if (f.shopName) f1Lines.push({ text: shop, bold: true, sep: '', parts: [{ id: 'shopName', text: shop }] });
      lines.slice(0, 4).forEach(l => f1Lines.push(l));
      const f1Size = Math.max(8, Math.min(18, Math.round(((dotH - pad * 2) / Math.max(2, f1Lines.length)) * 0.82 * scale)));
      f1Lines.forEach(l => {
        ctx.font = mkFont(f1Size, l.bold);
        ctx.textAlign = 'left';
        const fitted = fitText(l.text, faceW - pad * 2);
        ctx.fillText(fitted, pad, cy);
        if (Array.isArray(l.parts)) {
          let cpx = pad;
          const sepW = l.sep ? ctx.measureText(l.sep).width : 0;
          l.parts.forEach((p, pi) => {
            const pw = Math.ceil(ctx.measureText(p.text).width);
            snapEl(p.id, cpx, cy, pw, f1Size, { basePx: f1Size, bold: !!l.bold, align: 'left' });
            cpx += pw + (pi < l.parts.length - 1 ? sepW : 0);
          });
        }
        cy += Math.round(f1Size * lineSp);
      });
      // Center fold crease divider between Front & Back Face
      ctx.fillRect(faceW + 2, 3, 1, dotH - 6);
      // Preview-only visual tail loop silhouette (never printed on physical thermal sticker!)
      if (t._isPreviewSample) {
        ctx.save();
        ctx.fillStyle = 'rgba(148,163,184,0.16)';
        const tailH = Math.max(16, Math.round(dotH * 0.34));
        const tailY = Math.round((dotH - tailH) / 2);
        ctx.fillRect(printW + 2, tailY, dotW - printW - 4, tailH);
        ctx.strokeStyle = '#94a3b8';
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(printW + 2.5, tailY + 0.5, dotW - printW - 5, tailH - 1);
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 9px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('FOLD TAIL', printW + Math.round((dotW - printW) / 2), Math.max(2, tailY + Math.round((tailH - 10) / 2)));
        ctx.restore();
      }
      const x2 = faceW + 7;
      if (cfg.codeType === 'qr' || cfg.codeType === 'both') {
        const qSz = Math.max(24, Math.min(dotH - 8, Math.round(faceW * 0.44 * codeScale)));
        const qy = Math.max(4, Math.floor((dotH - qSz) / 2));
        drawQrDirectOnCanvas(ctx, tagCode, x2, qy, qSz, cfg.qrEcc, cfg.qrThickness, cfg.qrStyle);
        snapEl('qr', x2, qy, qSz, qSz, { basePx: qSz });
        const tx2 = x2 + qSz + 4;
        const maxTx2 = Math.max(24, faceW - qSz - 8);
        let y2 = pad;
        const f2Size = Math.max(9, Math.min(16, Math.round(dotH * 0.2 * scale)));
        if (f.tagCode) {
          ctx.font = mkFont(f2Size, true);
          const ftc = fitText(tagCode, maxTx2);
          ctx.fillText(ftc, tx2, y2);
          snapEl('tagCode', tx2, y2, Math.ceil(ctx.measureText(ftc).width), f2Size, { basePx: f2Size, bold: true, align: 'left' });
          y2 += Math.round(f2Size * lineSp);
        }
        lines.slice(1, 4).forEach(l => {
          if (y2 + f2Size > dotH - 2) return;
          ctx.font = mkFont(Math.max(8, f2Size - 1), l.bold);
          ctx.fillText(fitText(l.text, maxTx2), tx2, y2);
          y2 += Math.round(f2Size * lineSp);
        });
      } else if (cfg.codeType === 'barcode') {
        const bH = Math.max(22, Math.round(dotH * 0.54 * Math.min(1.15, codeScale)));
        draw1dBarcodeOnCanvas(ctx, tagCode, x2, 4, faceW - 6, bH, cfg.barcodeAlign || 'center', cfg.barcodeType);
        snapEl('barcode', x2, 4, faceW - 6, bH, { basePx: bH, align: cfg.barcodeAlign || 'center' });
        if (f.tagCode) {
          const f2Size = Math.max(9, Math.round(dotH * 0.22 * scale));
          ctx.font = mkFont(f2Size, true);
          ctx.textAlign = 'center';
          const ftc = fitText(tagCode, faceW - 6);
          const fw = Math.ceil(ctx.measureText(ftc).width);
          ctx.fillText(ftc, x2 + Math.floor((faceW - 6) / 2), bH + 6);
          snapEl('tagCode', x2 + Math.max(0, Math.floor((faceW - 6 - fw) / 2)), bH + 6, fw, f2Size, { basePx: f2Size, bold: true, align: 'center' });
          ctx.textAlign = 'left';
        }
      } else {
        let y2 = pad;
        const f2Size = Math.max(9, Math.round(dotH * 0.22 * scale));
        if (f.tagCode) {
          ctx.font = mkFont(f2Size, true);
          const ftc = fitText(tagCode, faceW - 6);
          ctx.fillText(ftc, x2, y2);
          snapEl('tagCode', x2, y2, Math.ceil(ctx.measureText(ftc).width), f2Size, { basePx: f2Size, bold: true, align: 'left' });
          y2 += Math.round(f2Size * lineSp);
        }
        lines.slice(2, 5).forEach(l => {
          if (y2 + f2Size > dotH - 2) return;
          ctx.font = mkFont(Math.max(8, f2Size - 1), l.bold);
          ctx.fillText(fitText(l.text, faceW - 6), x2, y2);
          y2 += Math.round(f2Size * lineSp);
        });
      }
      if (interactiveMeta) {
        interactiveMeta.autoSnapshot = autoSnap;
        interactiveMeta.dotW = dotW;
        interactiveMeta.dotH = dotH;
        interactiveMeta.textZone = { left: pad, right: printW - 4, top: pad, bottom: dotH - pad };
      }
    } else {
      // Standard Rectangular Label Layout (supports Landscape 50x25 / 25x12.5 AND Portrait 25x50 / 12.5x25 + TRUE 100% Fit 1mm End-to-End!)
      const isPortrait = dotH > dotW * 1.22;
      const isFit100 = !!cfg.fit100;
      const effLineSp = isFit100 ? Math.min(lineSp, 1.05) : Math.min(lineSp, 1.12);
      const basePadX = isFit100 ? (minDim >= 128 ? 8 : 5) : Math.max(5, Math.min(9, Math.round(minDim * 0.045)));
      const basePadY = isFit100 ? (minDim >= 128 ? 8 : 6) : Math.max(6, Math.min(9, Math.round(minDim * 0.045)));
      const padX = Math.max(bInsetX > 0 ? (bInsetX + 2) : basePadX, safePadX);
      const padY = Math.max(bInsetY > 0 ? (bInsetY + 2) : basePadY, safePadY);
      const innerW = Math.max(24, dotW - padX * 2);
      let bodyTop = padY + (cfg.topLine ? 3 : 0);
      const tcPos = cfg.tagCodePos || 'header';
      const showTcInHeader = f.tagCode && tcPos === 'header';
      const hasStdHeader = !!(f.shopName || showTcInHeader);
      const headFont = hasStdHeader ? Math.max(8, Math.min(30, Math.round(minDim * (isFit100 ? 0.145 : 0.13) * headScale))) : 0;
      const hBarH = headFont + (isFit100 ? 2 : 4);
      const stdHeaderH = !hasStdHeader ? 0 : (cfg.headerStyle === 'inverted'
        ? (hBarH + (isFit100 ? 2 : 4))
        : (cfg.headerStyle === 'line'
          ? (headFont + 2 + (isFit100 ? 2 : 3))
          : (cfg.headerStyle === 'dashed' ? (headFont + 2 + (isFit100 ? 3 : 4)) : (headFont + 2))));
      const drawStdHeaderAt = (topY) => {
        if (!hasStdHeader) return topY;
        if (cfg.headerStyle === 'inverted') {
          const invX = Math.max(safePadX, bInsetX > 0 ? (bInsetX - 1) : (padX - 1));
          ctx.fillStyle = '#000000';
          ctx.fillRect(invX, topY - 1, Math.max(12, dotW - invX * 2), hBarH + 2);
          ctx.fillStyle = '#ffffff';
        } else {
          ctx.fillStyle = '#000000';
        }
        ctx.font = mkFont(headFont, true);
        const hY = cfg.headerStyle === 'inverted' ? (topY + 1) : topY;
        const hAlign = (isPortrait && !(f.shopName && showTcInHeader) && cfg.textAlign !== 'right') ? 'center' : (cfg.textAlign || 'left');
        if (f.shopName && showTcInHeader) {
          const usableHeadW = innerW;
          const tcFit = fitFontAndText(tagCode, Math.round(usableHeadW * 0.44), headFont, true);
          const tcW = tcFit.width;
          ctx.textAlign = 'right';
          ctx.fillText(tcFit.text, dotW - padX, hY);
          snapEl('tagCode', dotW - padX - tcW, hY, tcW, tcFit.sz, { basePx: Math.round(tcFit.sz), bold: true, align: 'right' });
          const shMaxW = Math.max(24, usableHeadW - tcW - 6);
          const shFit = fitFontAndText(shop, shMaxW, headFont, true);
          ctx.textAlign = 'left';
          ctx.fillText(shFit.text, padX, hY);
          snapEl('shopName', padX, hY, shFit.width, shFit.sz, { basePx: Math.round(shFit.sz), bold: true, align: 'left' });
        } else if (f.shopName) {
          ctx.textAlign = hAlign;
          const hx = hAlign === 'center' ? dotW / 2 : (hAlign === 'right' ? dotW - padX : padX);
          const shFit = fitFontAndText(shop, innerW, headFont, true);
          const shW = shFit.width;
          ctx.fillText(shFit.text, hx, hY);
          const lx = hAlign === 'center' ? (dotW - shW) / 2 : (hAlign === 'right' ? dotW - padX - shW : padX);
          snapEl('shopName', lx, hY, shW, shFit.sz, { basePx: Math.round(shFit.sz), bold: true, align: hAlign });
        } else {
          ctx.textAlign = hAlign;
          const hx = hAlign === 'center' ? dotW / 2 : (hAlign === 'right' ? dotW - padX : padX);
          const tcFit = fitFontAndText(tagCode, innerW, headFont, true);
          const tcW = tcFit.width;
          ctx.fillText(tcFit.text, hx, hY);
          const lx = hAlign === 'center' ? (dotW - tcW) / 2 : (hAlign === 'right' ? dotW - padX - tcW : padX);
          snapEl('tagCode', lx, hY, tcW, tcFit.sz, { basePx: Math.round(tcFit.sz), bold: true, align: hAlign });
        }
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        if (cfg.headerStyle === 'inverted') {
          return topY + hBarH + (isFit100 ? 2 : 4);
        }
        const divY = topY + headFont + 2;
        if (cfg.headerStyle === 'line') {
          ctx.fillRect(padX, divY, innerW, 2);
          autoSnap._headerLine = { y: Number(((divY / Math.max(1, dotH)) * 100).toFixed(2)), pad: padX };
          return divY + (isFit100 ? 2 : 3);
        }
        if (cfg.headerStyle === 'dashed') {
          ctx.save();
          ctx.strokeStyle = '#000000';
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(padX, divY + 0.5); ctx.lineTo(dotW - padX, divY + 0.5); ctx.stroke();
          ctx.restore();
          autoSnap._headerLine = { y: Number(((divY / Math.max(1, dotH)) * 100).toFixed(2)), pad: padX };
          return divY + (isFit100 ? 3 : 4);
        }
        return divY;
      };
      const hasPortraitQr = isPortrait && (cfg.codeType === 'qr' || cfg.codeType === 'both');
      if (hasStdHeader && !hasPortraitQr) {
        bodyTop = drawStdHeaderAt(bodyTop);
      }

      let bodyBottom = dotH - padY - (cfg.bottomLine ? 3 : 0);
      const hasBarcode = cfg.codeType === 'barcode' || cfg.codeType === 'both';
      if (hasBarcode) {
        const barH = Math.max(16, Math.round(Math.min(bodyBottom - bodyTop, minDim) * (cfg.codeType === 'both' ? 0.25 : (isFit100 ? 0.34 : 0.31)) * Math.min(1.5, codeScale)));
        const tcBelowBarH = (f.tagCode && tcPos === 'below-barcode') ? Math.max(10, Math.round(minDim * 0.1 * scale)) : 0;
        if (cfg.barcodePos === 'top') {
          draw1dBarcodeOnCanvas(ctx, tagCode, padX, bodyTop, innerW, barH, cfg.barcodeAlign || 'center', cfg.barcodeType);
          snapEl('barcode', padX, bodyTop, innerW, barH, { basePx: barH, align: cfg.barcodeAlign || 'center' });
          bodyTop += barH + 2;
          if (tcBelowBarH) {
            ctx.font = mkFont(tcBelowBarH, true);
            ctx.textAlign = cfg.barcodeAlign || 'center';
            const bx = cfg.barcodeAlign === 'left' ? padX : (cfg.barcodeAlign === 'right' ? (dotW - padX) : dotW / 2);
            const tcTxt = fitText(tagCode, innerW);
            const tcW = Math.ceil(ctx.measureText(tcTxt).width);
            ctx.fillText(tcTxt, bx, bodyTop);
            const lx = cfg.barcodeAlign === 'left' ? padX : (cfg.barcodeAlign === 'right' ? dotW - padX - tcW : (dotW - tcW) / 2);
            snapEl('tagCode', lx, bodyTop, tcW, tcBelowBarH, { basePx: tcBelowBarH, bold: true, align: cfg.barcodeAlign || 'center' });
            ctx.textAlign = 'left';
            bodyTop += tcBelowBarH + 2;
          }
        } else {
          if (tcBelowBarH) {
            const tcY = bodyBottom - tcBelowBarH;
            ctx.font = mkFont(tcBelowBarH, true);
            ctx.textAlign = cfg.barcodeAlign || 'center';
            const bx = cfg.barcodeAlign === 'left' ? padX : (cfg.barcodeAlign === 'right' ? (dotW - padX) : dotW / 2);
            const tcTxt = fitText(tagCode, innerW);
            const tcW = Math.ceil(ctx.measureText(tcTxt).width);
            ctx.fillText(tcTxt, bx, tcY);
            const lx = cfg.barcodeAlign === 'left' ? padX : (cfg.barcodeAlign === 'right' ? dotW - padX - tcW : (dotW - tcW) / 2);
            snapEl('tagCode', lx, tcY, tcW, tcBelowBarH, { basePx: tcBelowBarH, bold: true, align: cfg.barcodeAlign || 'center' });
            ctx.textAlign = 'left';
            bodyBottom = tcY - 2;
          }
          const barY = bodyBottom - barH;
          draw1dBarcodeOnCanvas(ctx, tagCode, padX, barY, innerW, barH, cfg.barcodeAlign || 'center', cfg.barcodeType);
          snapEl('barcode', padX, barY, innerW, barH, { basePx: barH, align: cfg.barcodeAlign || 'center' });
          bodyBottom = barY - 3;
        }
      }

      let availH = Math.max(20, bodyBottom - bodyTop);
      let textLeft = padX;
      let textRight = dotW - padX;
      if (cfg.codeType === 'qr' || cfg.codeType === 'both') {
        const qrCapH = (f.tagCode && tcPos === 'below-qr') ? Math.max(10, Math.round(minDim * 0.095 * scale)) : 0;
        if (isPortrait) {
          // Tall portrait tag (e.g. 25x50mm, 12.5x25mm, or 15x25mm rotated 90°/270° into 25x15mm):
          // Center the ENTIRE [Header + QR + Text] stack as ONE cohesive unit so ZERO awkward empty gap appears below header or at left/right!
          const hdrBlockH = hasStdHeader ? (stdHeaderH + 4) : 0;
          const availQrTextH = Math.max(20, availH - hdrBlockH);
          const estLineCnt = Math.max(1, lines.length + ((f.tagCode && (tcPos === 'above-product' || (!hasBarcode && tcPos === 'below-barcode') || (cfg.codeType !== 'qr' && cfg.codeType !== 'both' && tcPos === 'below-qr'))) ? 1 : 0));
          const baseQrPort = Math.max(22, Math.min(innerW, Math.round(availQrTextH * (isFit100 ? 0.45 : 0.40))));
          const hardPortMax = Math.max(22, Math.min(innerW, Math.round(availQrTextH * 0.62) - qrCapH));
          const qrSize = Math.max(20, Math.min(hardPortMax, Math.round(baseQrPort * codeScale)));
          const qrX = Math.round((dotW - qrSize) / 2);
          const estLineH = Math.max(10, Math.min(24, Math.round(innerW * 0.18 * scale)));
          const estTextBlockH = Math.min(Math.max(20, availQrTextH - qrSize - qrCapH - 5), estLineCnt * Math.round(estLineH * effLineSp) + 3);
          const qrGap = cfg.showCodeDivider ? 8 : 4;
          const totalStackH = Math.min(availH, hdrBlockH + qrSize + qrCapH + qrGap + estTextBlockH);
          const stackTop = bodyTop + Math.max(0, Math.floor((availH - totalStackH) / 2));
          const innerTop = hasStdHeader ? (drawStdHeaderAt(stackTop) + 3) : stackTop;
          if (cfg.codePos === 'right') {
            const qrY = Math.min(bodyBottom - qrSize - qrCapH, innerTop + estTextBlockH + qrGap);
            const qrR = drawQrDirectOnCanvas(ctx, tagCode, qrX, qrY, qrSize, cfg.qrEcc, cfg.qrThickness, cfg.qrStyle);
            snapEl('qr', qrR ? qrR.x : qrX, qrR ? qrR.y : qrY, qrR ? qrR.w : qrSize, qrR ? qrR.h : qrSize, { basePx: qrSize });
            if (qrCapH) {
              const capAlignLeft = (cfg.textAlign || 'left') === 'left' && qrX <= dotW * 0.35;
              ctx.font = mkFont(qrCapH, true);
              const qt = fitText(tagCode, innerW);
              const qw = Math.ceil(ctx.measureText(qt).width);
              const capX = capAlignLeft ? qrX : (dotW - qw) / 2;
              ctx.textAlign = 'left';
              ctx.fillText(qt, capX, qrY + qrSize + 1);
              snapEl('tagCode', capX, qrY + qrSize + 1, qw, qrCapH, { basePx: qrCapH, bold: true, align: capAlignLeft ? 'left' : 'center' });
            }
            if (cfg.showCodeDivider) ctx.fillRect(padX, qrY - 4, innerW, 2);
            bodyTop = innerTop;
            bodyBottom = qrY - (cfg.showCodeDivider ? 6 : 4);
          } else {
            const qrY = innerTop;
            const qrR = drawQrDirectOnCanvas(ctx, tagCode, qrX, qrY, qrSize, cfg.qrEcc, cfg.qrThickness, cfg.qrStyle);
            snapEl('qr', qrR ? qrR.x : qrX, qrR ? qrR.y : qrY, qrR ? qrR.w : qrSize, qrR ? qrR.h : qrSize, { basePx: qrSize });
            if (qrCapH) {
              const capAlignLeft = (cfg.textAlign || 'left') === 'left' && qrX <= dotW * 0.35;
              ctx.font = mkFont(qrCapH, true);
              const qt = fitText(tagCode, innerW);
              const qw = Math.ceil(ctx.measureText(qt).width);
              const capX = capAlignLeft ? qrX : (dotW - qw) / 2;
              ctx.textAlign = 'left';
              ctx.fillText(qt, capX, qrY + qrSize + 1);
              snapEl('tagCode', capX, qrY + qrSize + 1, qw, qrCapH, { basePx: qrCapH, bold: true, align: capAlignLeft ? 'left' : 'center' });
            }
            const nextY = qrY + qrSize + qrCapH + 3;
            if (cfg.showCodeDivider) ctx.fillRect(padX, nextY, innerW, 2);
            bodyTop = nextY + (cfg.showCodeDivider ? 5 : 2);
            bodyBottom = Math.min(bodyBottom, Math.max(bodyTop + 20, stackTop + totalStackH));
          }
          availH = Math.max(20, bodyBottom - bodyTop);
          if ((cfg.textAlign || 'left') === 'left' && qrX > padX && qrX <= dotW * 0.35 && (textRight - qrX) >= dotW * 0.6) {
            textLeft = qrX;
          }
        } else {
          // Landscape / Square tag (e.g. 50x25mm, 25x15mm, 25x12.5mm): size QR proportionally inside innerW so text has ample non-truncating width!
          const baseQrByW = Math.round(innerW * (cfg.columns > 1 ? 0.42 : (isFit100 ? 0.44 : 0.39)));
          const maxQrByH = Math.max(20, availH - qrCapH);
          const hardQrByW = Math.round(innerW * 0.62);
          const baseQr = Math.max(20, Math.min(maxQrByH, baseQrByW));
          const qrSize = Math.max(18, Math.min(maxQrByH, hardQrByW, Math.round(baseQr * codeScale)));
          const qrY = bodyTop + Math.max(0, Math.floor((availH - qrSize - qrCapH) / 2));
          if (cfg.codePos === 'right') {
            const qrX = dotW - padX - qrSize;
            const qrR = drawQrDirectOnCanvas(ctx, tagCode, qrX, qrY, qrSize, cfg.qrEcc, cfg.qrThickness, cfg.qrStyle);
            snapEl('qr', qrR ? qrR.x : qrX, qrR ? qrR.y : qrY, qrR ? qrR.w : qrSize, qrR ? qrR.h : qrSize, { basePx: qrSize });
            if (qrCapH) {
              ctx.font = mkFont(qrCapH, true);
              ctx.textAlign = 'center';
              const qt = fitText(tagCode, qrSize + 8);
              const qw = Math.ceil(ctx.measureText(qt).width);
              ctx.fillText(qt, qrX + qrSize / 2, qrY + qrSize + 1);
              snapEl('tagCode', qrX + (qrSize - qw) / 2, qrY + qrSize + 1, qw, qrCapH, { basePx: qrCapH, bold: true, align: 'center' });
              ctx.textAlign = 'left';
            }
            if (cfg.showCodeDivider) ctx.fillRect(qrX - 3, bodyTop + 1, 2, availH - 2);
            textRight = qrX - (cfg.showCodeDivider ? 6 : 4);
          } else {
            const qrR = drawQrDirectOnCanvas(ctx, tagCode, padX, qrY, qrSize, cfg.qrEcc, cfg.qrThickness, cfg.qrStyle);
            snapEl('qr', qrR ? qrR.x : padX, qrR ? qrR.y : qrY, qrR ? qrR.w : qrSize, qrR ? qrR.h : qrSize, { basePx: qrSize });
            if (qrCapH) {
              ctx.font = mkFont(qrCapH, true);
              ctx.textAlign = 'center';
              const qt = fitText(tagCode, qrSize + 8);
              const qw = Math.ceil(ctx.measureText(qt).width);
              ctx.fillText(qt, padX + qrSize / 2, qrY + qrSize + 1);
              snapEl('tagCode', padX + (qrSize - qw) / 2, qrY + qrSize + 1, qw, qrCapH, { basePx: qrCapH, bold: true, align: 'center' });
              ctx.textAlign = 'left';
            }
            if (cfg.showCodeDivider) ctx.fillRect(padX + qrSize + 3, bodyTop + 1, 2, availH - 2);
            textLeft = padX + qrSize + (cfg.showCodeDivider ? 7 : 4);
          }
        }
      }

      const bodyLines = (f.tagCode && (tcPos === 'above-product' || (!hasBarcode && tcPos === 'below-barcode') || (cfg.codeType !== 'qr' && cfg.codeType !== 'both' && tcPos === 'below-qr')))
        ? [{ text: cfg.uppercase ? tagCode.toUpperCase() : tagCode, bold: true, lg: false, sep: '', parts: [{ id: 'tagCode', text: cfg.uppercase ? tagCode.toUpperCase() : tagCode }] }, ...lines]
        : lines;
      const textMaxW = Math.max(24, textRight - textLeft);
      const lineCount = Math.max(1, bodyLines.length);
      // Lock baseFont to the template's configured line count so tags without optional fields (e.g. Silver tags with blank HUID) keep the EXACT same font size & alignment as Test 1 Row!
      let cfgTemplateLines = (f.tagCode && (tcPos === 'above-product' || (!hasBarcode && tcPos === 'below-barcode') || (cfg.codeType !== 'qr' && cfg.codeType !== 'both' && tcPos === 'below-qr'))) ? 1 : 0;
      if (f.product) cfgTemplateLines++;
      if (f.grossWeight && f.netWeight) cfgTemplateLines += (Number(cfg.columns) > 1 || Number(cfg.widthMm) <= 34) ? 2 : 1;
      else if (f.grossWeight || f.netWeight) cfgTemplateLines++;
      if (f.lessWeight || f.wastage || f.makingCharge) cfgTemplateLines++;
      if (f.metalPurity || f.pieces || f.size) cfgTemplateLines++;
      if (f.huid) cfgTemplateLines++;
      if (f.rate || f.totalAmount) cfgTemplateLines++;
      if (f.model || f.location || f.tagDate) cfgTemplateLines++;
      if (cfg.footerText) cfgTemplateLines++;
      const fontSlotCount = Math.max(lineCount, cfgTemplateLines);
      const stepY = Math.floor(availH / fontSlotCount);
      const baseFont = isFit100
        ? Math.max(8, Math.min(44, Math.round(Math.min(stepY * 0.90, (isPortrait ? dotW * 0.28 : minDim * 0.24)) * scale)))
        : Math.max(8, Math.min(34, Math.round(Math.min(stepY * 0.84, minDim * 0.175) * scale)));
      const totMult = (cfg.totalFontScale || 115) / 100;
      // Pre-measure lines (supports optional Word Wrap when cfg.wrapText is ON, or crisp single-line fit when OFF!)
      const measuredLines = bodyLines.map(l => {
        const wantSz = l.isTotal
          ? Math.max(8, Math.min(46, Math.round(baseFont * totMult)))
          : (l.lg ? Math.min(42, Math.round(baseFont * 1.10)) : baseFont);
        if (cfg.wrapText) {
          ctx.font = mkFont(wantSz, l.bold);
          if (ctx.measureText(l.text).width > textMaxW) {
            const wLines = wrapTextToLines(l.text, textMaxW, 2);
            const maxW = Math.min(textMaxW, Math.max(...wLines.map(wl => Math.ceil(ctx.measureText(wl).width))));
            return { l, sz: wantSz, fitted: wLines[0], wrapped: wLines, lineW: maxW };
          }
        }
        const fitLine = fitFontAndText(l.text, textMaxW, wantSz, l.bold);
        return { l, sz: fitLine.sz, fitted: fitLine.text, wrapped: null, lineW: fitLine.width };
      });
      const rawBlockH = measuredLines.reduce((acc, m, idx) => acc + Math.round(m.sz * effLineSp) * (m.wrapped ? m.wrapped.length : 1) + (cfg.rowDividers && idx < measuredLines.length - 1 ? 2 : 0), 0);
      const extraPerGap = (lineCount > 1 && availH > rawBlockH)
        ? Math.min(isFit100 ? Math.floor((availH - rawBlockH) / (lineCount - 1)) : Math.floor((availH - rawBlockH) / (lineCount + 1)), Math.round(baseFont * 0.75))
        : 0;
      const finalBlockH = rawBlockH + extraPerGap * Math.max(0, lineCount - 1);
      let cy = bodyTop + Math.max(0, Math.floor((availH - finalBlockH) / 2));
      const drawX = cfg.textAlign === 'center' ? (textLeft + textMaxW / 2) : (cfg.textAlign === 'right' ? textRight : textLeft);
      ctx.textAlign = cfg.textAlign || 'left';
      measuredLines.forEach(({ l, sz, fitted, wrapped, lineW }, li) => {
        if (cy + 6 > bodyBottom) return;
        ctx.font = mkFont(sz, l.bold);
        if (wrapped && wrapped.length > 1) {
          wrapped.forEach((wl, wi) => {
            if (cy + 6 <= bodyBottom) {
              ctx.fillText(wl, drawX, cy);
              if (wi === 0 && Array.isArray(l.parts) && l.parts.length) {
                const lineStartX = cfg.textAlign === 'center' ? (textLeft + (textMaxW - lineW) / 2) : (cfg.textAlign === 'right' ? (textRight - lineW) : textLeft);
                snapEl(l.parts[0].id, lineStartX, cy, lineW, sz * wrapped.length, { basePx: Math.round(sz), bold: !!l.bold, align: cfg.textAlign || 'left' });
              }
              cy += Math.round(sz * effLineSp);
            }
          });
          if (li < lineCount - 1) cy += extraPerGap;
        } else {
          ctx.fillText(fitted, drawX, cy);
          // Record EXACT pixel snapshot of EVERY field on this line so Free Drag starts 100% pixel-identical!
          const lineStartX = cfg.textAlign === 'center' ? (textLeft + (textMaxW - lineW) / 2) : (cfg.textAlign === 'right' ? (textRight - lineW) : textLeft);
          if (Array.isArray(l.parts) && l.parts.length) {
            let curPartX = lineStartX;
            const sepW = l.sep ? ctx.measureText(l.sep).width : 0;
            l.parts.forEach((p, pi) => {
              const pw = Math.ceil(ctx.measureText(p.text).width);
              snapEl(p.id, curPartX, cy, pw, sz, { basePx: Math.round(sz), bold: !!l.bold, align: cfg.textAlign || 'left' });
              curPartX += pw + (pi < l.parts.length - 1 ? sepW : 0);
            });
          }
          cy += Math.round(sz * effLineSp) + (li < lineCount - 1 ? extraPerGap : 0);
        }
        if (cfg.rowDividers && li < bodyLines.length - 1 && cy < bodyBottom - 2) {
          ctx.fillRect(textLeft, cy - 1, textMaxW, 1);
          cy += 2;
        }
      });
      ctx.textAlign = 'left';
      if (interactiveMeta) {
        interactiveMeta.autoSnapshot = autoSnap;
        interactiveMeta.dotW = dotW;
        interactiveMeta.dotH = dotH;
        interactiveMeta.textZone = { left: textLeft, right: textRight, top: bodyTop, bottom: bodyBottom };
      }
    }

    // Apply overall content zoom (shrink / enlarge entire label after test print!)
    const zoom = (cfg.contentScale || 100) / 100;
    let finalBase = base;
    if (Math.abs(zoom - 1) > 0.005) {
      const zc = document.createElement('canvas');
      zc.width = dotW; zc.height = dotH;
      const zctx = zc.getContext('2d');
      zctx.fillStyle = '#ffffff';
      zctx.fillRect(0, 0, dotW, dotH);
      const dw = Math.round(dotW * zoom);
      const dh = Math.round(dotH * zoom);
      zctx.drawImage(base, Math.round((dotW - dw) / 2), Math.round((dotH - dh) / 2), dw, dh);
      finalBase = zc;
    }

    if (skipTransform) return finalBase;
    // Apply Offset X/Y (mm) & Rotation (0/90/180/270)
    const ox = Math.round((cfg.offsetXMm || 0) * 8);
    const oy = Math.round((cfg.offsetYMm || 0) * 8);
    const rot = Number(cfg.rotation) || 0;
    if (ox === 0 && oy === 0 && rot === 0) return finalBase;
    const out = document.createElement('canvas');
    const swap = rot === 90 || rot === 270;
    out.width = swap ? dotH : dotW;
    out.height = swap ? dotW : dotH;
    const octx = out.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, out.width, out.height);
    octx.save();
    octx.translate(out.width / 2 + ox, out.height / 2 + oy);
    octx.rotate((rot * Math.PI) / 180);
    octx.drawImage(finalBase, -dotW / 2, -dotH / 2);
    octx.restore();
    return out;
  }

  function renderTagRowCanvas(rowItems, cfgOverride, showPreviewGuides = false, interactiveMeta = null) {
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), cfgOverride || {}), getDevicePrinterPref());
    const cols = Math.max(1, Math.min(3, Number(cfg.columns) || 1));
    const colGapMm = cols > 1 ? Math.max(0, Math.min(15, Number(cfg.columnGapMm ?? 2) || 0)) : 0;
    const marginLeftMm = Math.max(0, Math.min(20, Number(cfg.marginLeftMm ?? 0) || 0));
    const marginRightMm = Math.max(0, Math.min(20, Number(cfg.marginRightMm ?? 0) || 0));
    const marginTopMm = Math.max(0, Math.min(15, Number(cfg.marginTopMm ?? 0) || 0));
    const marginBottomMm = Math.max(0, Math.min(15, Number(cfg.marginBottomMm ?? 0) || 0));
    const wMm = cfg.widthMm;
    const hMm = cfg.heightMm;
    const rotSlot = cols > 1 && !!cfg.rotateEachTag90;
    const slotWMm = rotSlot ? hMm : wMm;
    const slotHMm = rotSlot ? wMm : hMm;
    const isContMedia = cfg.mediaType === 'continuous';
    const rawRot = Number(cfg.rotation) || 0;
    const normRot = [0, 90, 180, 270].includes(rawRot) ? rawRot : (((Math.round(rawRot / 90) * 90) % 360) + 360) % 360;
    const rowRot = cols > 1 ? 0 : normRot;
    // Only continuous rolls expand physical media with outer margins; die-cut Gap/Black-mark labels ALWAYS keep exact physical slotWMm×slotHMm and inset margins inside!
    const totalWMm = isContMedia
      ? Number((marginLeftMm + slotWMm * cols + colGapMm * (cols - 1) + marginRightMm).toFixed(1))
      : Number((slotWMm * cols + colGapMm * (cols - 1)).toFixed(1));
    const totalHMm = isContMedia
      ? Number((marginTopMm + slotHMm + marginBottomMm).toFixed(1))
      : Number(slotHMm.toFixed(1));
    const singleW = Math.max(80, Math.round(slotWMm * 8));
    const singleH = Math.max(72, Math.round(slotHMm * 8));
    const leftPx = Math.round(marginLeftMm * 8);
    const rightPx = Math.round(marginRightMm * 8);
    const topPx = Math.round(marginTopMm * 8);
    const bottomPx = Math.round(marginBottomMm * 8);
    const sheetLeftPx = isContMedia ? leftPx : 0;
    const sheetRightPx = isContMedia ? rightPx : 0;
    // Map visual Top/Right/Bottom/Left margins inversely through rowRot for 1-Up die-cut labels so Top/Left/Right/Bot always stay true after 90/180/270° rotation!
    const prePads1Up = isContMedia
      ? { l: 0, r: 0, t: 0, b: 0 }
      : (rowRot === 90
          ? { l: topPx, r: bottomPx, t: rightPx, b: leftPx }
          : (rowRot === 180
              ? { l: rightPx, r: leftPx, t: bottomPx, b: topPx }
              : (rowRot === 270
                  ? { l: bottomPx, r: topPx, t: leftPx, b: rightPx }
                  : { l: leftPx, r: rightPx, t: topPx, b: bottomPx })));
    const innerLeftPx = (!isContMedia && cols > 1) ? leftPx : prePads1Up.l;
    const innerRightPx = (!isContMedia && cols > 1) ? rightPx : prePads1Up.r;
    const innerTopPx = isContMedia ? topPx : (cols > 1 ? topPx : prePads1Up.t);
    const innerBottomPx = isContMedia ? 0 : (cols > 1 ? bottomPx : prePads1Up.b);
    const gapPx = Math.round(colGapMm * 8);
    const contentW = sheetLeftPx + singleW * cols + gapPx * (cols - 1) + sheetRightPx;
    const rowW = Math.max(80, Math.ceil(contentW / 8) * 8);
    const rowH = isContMedia ? (topPx + singleH + bottomPx) : singleH;
    const drawW = isContMedia ? singleW : Math.max(48, singleW - innerLeftPx - innerRightPx);
    const drawH = isContMedia ? singleH : Math.max(40, singleH - innerTopPx - innerBottomPx);

    const base = document.createElement('canvas');
    base.width = rowW; base.height = rowH;
    const ctx = base.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, rowW, rowH);

    // Physical printhead-aware safe padding so 1-Up/2-Up rows wider than the 48mm (384 dot) thermal head keep clean printable borders
    const effHeadDotsRaw = resolveEffectiveTagHeadDots(cfg, getDevicePrinterPref());
    const effHeadDots = effHeadDotsRaw > 0 ? Math.round(effHeadDotsRaw * (8 / dotsPerMmFor(cfg))) : 0;
    const overhangPx = (effHeadDots > 0 && rowW > effHeadDots) ? Math.ceil((rowW - effHeadDots) / 2) : 0;
    const slotSafeX = overhangPx > 0
      ? (cols > 1
          ? (colGapMm <= 0.5 ? 8 : Math.min(Math.floor(singleW * 0.22), Math.max(overhangPx + 4, 24)))
          : Math.min(20, Math.max(overhangPx + 4, 10)))
      : (singleW >= 120 ? 5 : 4);
    const slotSafeY = drawH <= 144 ? 9 : 6;

    // Subtle visual preview guides for Left/Right/Top/Bottom Margins & Middle Barcode Gap (preview only!)
    if (showPreviewGuides) {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.13)';
      if (isContMedia) {
        if (sheetLeftPx > 0) ctx.fillRect(0, 0, sheetLeftPx, rowH);
        if (sheetRightPx > 0) ctx.fillRect(Math.max(0, contentW - sheetRightPx), 0, rowW - Math.max(0, contentW - sheetRightPx), rowH);
        if (topPx > 0) ctx.fillRect(0, 0, rowW, topPx);
        if (bottomPx > 0) ctx.fillRect(0, Math.max(0, rowH - bottomPx), rowW, bottomPx);
      } else {
        for (let c = 0; c < cols; c++) {
          const sx = c * (singleW + gapPx);
          if (innerLeftPx > 0) ctx.fillRect(sx, 0, innerLeftPx, rowH);
          if (innerRightPx > 0) ctx.fillRect(sx + singleW - innerRightPx, 0, innerRightPx, rowH);
          if (innerTopPx > 0) ctx.fillRect(sx, 0, singleW, innerTopPx);
          if (innerBottomPx > 0) ctx.fillRect(sx, rowH - innerBottomPx, singleW, innerBottomPx);
        }
      }
      if (cols > 1 && gapPx > 0) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        for (let c = 0; c < cols - 1; c++) {
          const gx = sheetLeftPx + (c + 1) * singleW + c * gapPx;
          ctx.fillRect(gx, innerTopPx, gapPx, drawH);
        }
      }
    }

    const slotRot = cols > 1 ? (((rotSlot ? 90 : 0) + normRot) % 360) : 0;
    const needSwapSticker = cols > 1 && (slotRot === 90 || slotRot === 270);
    const effSlotWMm = (!isContMedia) ? (drawW / 8) : (cols > 1 ? (drawW / 8) : wMm);
    const effSlotHMm = (!isContMedia) ? (drawH / 8) : (cols > 1 ? slotHMm : hMm);
    const stickerWMm = cols > 1 ? (needSwapSticker ? effSlotHMm : effSlotWMm) : effSlotWMm;
    const stickerHMm = cols > 1 ? (needSwapSticker ? effSlotWMm : effSlotHMm) : effSlotHMm;
    const stickerCfg = Object.assign({}, cfg, {
      widthMm: stickerWMm,
      heightMm: stickerHMm,
      _safePadXPx: cols > 1 ? (needSwapSticker ? slotSafeY : slotSafeX) : slotSafeX,
      _safePadYPx: cols > 1 ? (needSwapSticker ? slotSafeX : slotSafeY) : slotSafeY
    });

    const list = Array.isArray(rowItems) ? rowItems : [rowItems];
    for (let c = 0; c < cols; c++) {
      const slotX = sheetLeftPx + c * (singleW + gapPx);
      const x = slotX + innerLeftPx;
      const item = list[c];
      if (item) {
        const sticker = renderTagCanvas(item, stickerCfg, true, c === 0 ? interactiveMeta : null);
        if (cols > 1 && slotRot) {
          // Rotate each individual tag cleanly through ALL 4 angles (0° / 90° / 180° / 270°) inside its physical slot without collapsing 2-Up rows!
          const dw = needSwapSticker ? drawH : drawW;
          const dh = needSwapSticker ? drawW : drawH;
          ctx.save();
          ctx.imageSmoothingEnabled = !(sticker.width === dw && sticker.height === dh);
          ctx.translate(x + drawW / 2, innerTopPx + drawH / 2);
          ctx.rotate((slotRot * Math.PI) / 180);
          ctx.drawImage(sticker, -dw / 2, -dh / 2, dw, dh);
          ctx.restore();
        } else {
          ctx.save();
          ctx.imageSmoothingEnabled = !(sticker.width === drawW && sticker.height === drawH);
          ctx.drawImage(sticker, x, innerTopPx, drawW, drawH);
          ctx.restore();
        }
      }
    }
    const swap = rowRot === 90 || rowRot === 270;
    const hwOffX = !showPreviewGuides && !!cfgOverride?._useHardwareOffsetX;
    const hwOffY = !showPreviewGuides && !!(cfgOverride?._useHardwareOffsetY || cfgOverride?._useHardwareOffset);
    const ox = hwOffX ? 0 : Math.round((cfg.offsetXMm || 0) * 8);
    const oy = hwOffY ? 0 : Math.round((cfg.offsetYMm || 0) * 8);
    const mir = !!cfg.mirrorPrint;

    let finalCanvas = base;
    if (ox !== 0 || oy !== 0 || rowRot !== 0 || mir) {
      const out = document.createElement('canvas');
      out.width = swap ? rowH : rowW;
      out.height = swap ? rowW : rowH;
      const octx = out.getContext('2d');
      octx.fillStyle = '#ffffff';
      octx.fillRect(0, 0, out.width, out.height);
      octx.save();
      octx.translate(out.width / 2 + ox, out.height / 2 + oy);
      if (mir) octx.scale(-1, 1);
      if (rowRot) octx.rotate((rowRot * Math.PI) / 180);
      octx.drawImage(base, -rowW / 2, -rowH / 2);
      octx.restore();
      finalCanvas = out;
    }

    if (interactiveMeta) {
      interactiveMeta.leftPx = leftPx;
      interactiveMeta.sheetLeftPx = sheetLeftPx;
      interactiveMeta.innerLeftPx = innerLeftPx;
      interactiveMeta.rightPx = rightPx;
      interactiveMeta.topPx = topPx;
      interactiveMeta.bottomPx = bottomPx;
      interactiveMeta.gapPx = gapPx;
      interactiveMeta.singleW = singleW;
      interactiveMeta.singleH = singleH;
      interactiveMeta.drawW = drawW;
      interactiveMeta.drawH = drawH;
      interactiveMeta.rowW = rowW;
      interactiveMeta.rowH = rowH;
      interactiveMeta.rotateEachTag90 = rotSlot;
      interactiveMeta.slotRot = slotRot;
      interactiveMeta.rowRot = rowRot;
      interactiveMeta.ox = ox;
      interactiveMeta.oy = oy;
      interactiveMeta.mir = mir;
      interactiveMeta.contentScale = Number(cfg.contentScale) || 100;
      interactiveMeta.outW = finalCanvas.width;
      interactiveMeta.outH = finalCanvas.height;

      // Pixel-exact 4-side edge whitespace scan on Sticker 0 BEFORE overlays
      const scanW = cols > 1 ? singleW : finalCanvas.width;
      const scanH = cols > 1 ? singleH : finalCanvas.height;
      const scanX0 = cols > 1 ? sheetLeftPx : 0;
      let minIx = scanW, maxIx = -1, minIy = scanH, maxIy = -1;
      try {
        const fctx = finalCanvas.getContext('2d');
        const idata = fctx.getImageData(scanX0, 0, Math.min(scanW, finalCanvas.width - scanX0), Math.min(scanH, finalCanvas.height)).data;
        const rw = Math.min(scanW, finalCanvas.width - scanX0);
        const rh = Math.min(scanH, finalCanvas.height);
        for (let yy = 0; yy < rh; yy++) {
          const rowOff = yy * rw * 4;
          for (let xx = 0; xx < rw; xx++) {
            const p = rowOff + xx * 4;
            if (idata[p] < 105 && idata[p + 1] < 105 && idata[p + 2] < 110) {
              if (xx < minIx) minIx = xx;
              if (xx > maxIx) maxIx = xx;
              if (yy < minIy) minIy = yy;
              if (yy > maxIy) maxIy = yy;
            }
          }
        }
      } catch (_) {}
      if (maxIx >= minIx && maxIy >= minIy) {
        interactiveMeta.inkSpace = {
          leftMm: Number((minIx / 8).toFixed(2)),
          rightMm: Number(((scanW - 1 - maxIx) / 8).toFixed(2)),
          topMm: Number((minIy / 8).toFixed(2)),
          bottomMm: Number(((scanH - 1 - maxIy) / 8).toFixed(2)),
          usedWMm: Number(((maxIx - minIx + 1) / 8).toFixed(2)),
          usedHMm: Number(((maxIy - minIy + 1) / 8).toFixed(2)),
          slotWMm: Number((scanW / 8).toFixed(1)),
          slotHMm: Number((scanH / 8).toFixed(1))
        };
      } else {
        interactiveMeta.inkSpace = { leftMm: Number((scanW / 16).toFixed(1)), rightMm: Number((scanW / 16).toFixed(1)), topMm: Number((scanH / 16).toFixed(1)), bottomMm: Number((scanH / 16).toFixed(1)), usedWMm: 0, usedHMm: 0, slotWMm: Number((scanW / 8).toFixed(1)), slotHMm: Number((scanH / 8).toFixed(1)) };
      }

      // Compute exact printable head crop window (e.g. 48mm / 384-dot thermal head) on oversized rows so Live Preview matches physical print 1:1
      if (effHeadDots > 0 && finalCanvas.width > effHeadDots) {
        const hw = computeHeadCropWindow(finalCanvas, effHeadDots, cfg);
        const hCropX = hw.baseCropX - ox;
        const hEndX = hCropX + effHeadDots;
        let leftClipDark = 0, rightClipDark = 0;
        let leftClipPx = 0, rightClipPx = 0;
        if (hw.bounds) {
          if (hw.bounds.minX < hCropX) leftClipPx = hCropX - hw.bounds.minX;
          if (hw.bounds.maxX >= hEndX) rightClipPx = hw.bounds.maxX - (hEndX - 1);
          try {
            const fctx = finalCanvas.getContext('2d');
            const fullD = fctx.getImageData(0, 0, finalCanvas.width, finalCanvas.height).data;
            for (let yy = 0; yy < finalCanvas.height; yy++) {
              const rowOff = yy * finalCanvas.width * 4;
              for (let xx = 0; xx < finalCanvas.width; xx++) {
                if (xx >= hCropX && xx < hEndX) continue;
                const p = rowOff + xx * 4;
                if (fullD[p] < 130 && fullD[p + 1] < 130 && fullD[p + 2] < 135) {
                  if (xx < hCropX) leftClipDark++;
                  else rightClipDark++;
                }
              }
            }
          } catch (_) {}
        }
        interactiveMeta.headClip = {
          headDots: effHeadDots,
          headMm: Number((effHeadDots / 8).toFixed(1)),
          rowMm: Number((finalCanvas.width / 8).toFixed(1)),
          cropX: hCropX,
          endX: hEndX,
          mode: hw.mode,
          leftDeadMm: Number((Math.max(0, hCropX) / 8).toFixed(1)),
          rightDeadMm: Number((Math.max(0, finalCanvas.width - hEndX) / 8).toFixed(1)),
          leftClipMm: Number((leftClipPx / 8).toFixed(1)),
          rightClipMm: Number((rightClipPx / 8).toFixed(1)),
          leftClipInk: leftClipDark,
          rightClipInk: rightClipDark,
          anyClipInk: leftClipDark > 0 || rightClipDark > 0
        };
      } else {
        interactiveMeta.headClip = null;
      }
    }

    if (showPreviewGuides) {
      if (cols > 1 || leftPx > 0 || rightPx > 0 || topPx > 0 || bottomPx > 0) {
        const gctx = finalCanvas.getContext('2d');
        gctx.save();
        gctx.strokeStyle = '#64748b';
        gctx.setLineDash([4, 3]);
        gctx.lineWidth = 1;
        for (let c = 0; c < cols; c++) {
          const slotX = sheetLeftPx + c * (singleW + gapPx);
          if (cols === 1 && rowRot !== 0) {
            gctx.strokeRect(0.5, 0.5, finalCanvas.width - 1, finalCanvas.height - 1);
          } else {
            gctx.strokeRect(slotX + 0.5, 0.5, singleW - 1, singleH - 1);
          }
        }
        gctx.restore();
      }
    }

    return {
      canvas: finalCanvas,
      totalWMm: swap ? totalHMm : totalWMm,
      totalHMm: swap ? totalWMm : totalHMm,
      columns: cols,
      colGapMm,
      marginLeftMm,
      marginRightMm,
      marginTopMm,
      marginBottomMm,
      rotateEachTag90: rotSlot,
      rotation: normRot,
      slotWMm,
      slotHMm
    };
  }

  function groupItemsIntoLabelRows(items, cfg) {
    const cols = Math.max(1, Math.min(3, Number(cfg?.columns) || 1));
    const copies = Math.max(1, Math.min(10, Math.round(Number(cfg?.copiesPerTag ?? 1) || 1)));
    const startOff = cols > 1 ? Math.max(0, Math.min(cols - 1, Math.round(Number(cfg?.startColOffset ?? 0) || 0))) : 0;
    const srcList = Array.isArray(items) ? items.slice() : [];
    if (!srcList.length) return [];
    const expanded = [];
    for (let i = 0; i < startOff; i++) expanded.push(null);
    srcList.forEach(item => {
      for (let k = 0; k < copies; k++) expanded.push(item);
    });
    if (cols > 1 && srcList.length === 1 && copies === 1 && startOff === 0 && cfg?.singleTagFillRow) {
      return [Array.from({ length: cols }, () => srcList[0])];
    }
    const rows = [];
    for (let i = 0; i < expanded.length; i += cols) {
      rows.push(expanded.slice(i, i + cols));
    }
    return rows;
  }

  function resolveTagHwOffsetFlags(proto) {
    const p = String(proto || '').toLowerCase();
    const useHwY = p === 'tspl' || p === 'zpl' || p === 'cpcl' || p === 'escpos-label' || p === 'detong';
    const useHwX = p === 'tspl' || p === 'zpl' || p === 'cpcl' || p === 'escpos-label' || p === 'detong';
    return { useHwX, useHwY };
  }

  async function printTagsOverBluetooth(items, tagOpts = {}) {
    const preRows = Array.isArray(tagOpts?.preGroupedRows) && tagOpts.preGroupedRows.length ? tagOpts.preGroupedRows : null;
    if (!preRows && (!Array.isArray(items) || !items.length)) return { ok: false, error: 'No tags to print.' };
    const readyTgt = await ensureBluetoothTargetReady(tagOpts.printerName || '', tagOpts.port || '', !tagOpts.silentIfNoBt);
    if (!readyTgt.ok) return { ok: false, noTarget: true, error: 'Bluetooth printer not paired or disconnected. Connect once in Windows/Phone Bluetooth Settings or Settings -> Printer -> Bluetooth.' };
    const tgt = { name: readyTgt.name, port: readyTgt.port };
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), tagOpts || {}), getDevicePrinterPref());
    const rows = preRows || groupItemsIntoLabelRows(items, cfg);
    const totalCount = Array.isArray(items) && items.length ? items.length : rows.reduce((s, r) => s + (Array.isArray(r) ? r.filter(Boolean).length : 0), 0);
    const proto = resolveBtProtocol(tgt.name, cfg.protocol, true);
    const modeLbl = cfg.columns > 1 ? (cfg.columns + '-Up Side-by-Side') : 'Single';
    try {
      notify('Printing ' + totalCount + ' tag(s) (' + cfg.widthMm + '×' + cfg.heightMm + 'mm · ' + proto.toUpperCase() + ')…');
      const { useHwX, useHwY } = resolveTagHwOffsetFlags(proto, cfg);
      const protoCfg = Object.assign({}, cfg, { printerName: tgt.name || cfg.printerName || '' });
      const renderCfg = (useHwY || useHwX) ? Object.assign({}, protoCfg, { _useHardwareOffsetX: useHwX, _useHardwareOffsetY: useHwY }) : protoCfg;
      for (let i = 0; i < rows.length; i++) {
        const rendered = renderTagRowCanvas(rows[i], renderCfg, false);
        const bytes = buildTagProtocolBytes(proto, rendered.canvas, rendered.totalWMm, rendered.totalHMm, protoCfg, i === rows.length - 1);
        const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
        if (!res?.ok) return { ok: false, error: res?.error || 'Bluetooth tag print failed.' };
        if (i + 1 < rows.length) await new Promise(r => setTimeout(r, 700));
      }
      try {
        if (typeof window.glRecordActivity === 'function') {
          window.glRecordActivity('Tag Printed (Bluetooth)', totalCount + ' tag(s) · ' + rows.length + ' row(s) · ' + cfg.widthMm + '×' + cfg.heightMm + 'mm (' + modeLbl + ') · ' + proto.toUpperCase() + ' on ' + (tgt.name || 'BT Printer'));
        }
      } catch (_) {}
      notify('Printed ' + totalCount + ' tag(s) (' + cfg.widthMm + '×' + cfg.heightMm + 'mm)');
      return { ok: true, count: totalCount, rows: rows.length, protocol: proto };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }
  async function testBluetoothPrinter(widthMm = 50, shopName = 'Goldleaf ERP', explicitName = '', explicitPort = '', cfgOverride = null, customSamples = null) {
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), cfgOverride || {}), getDevicePrinterPref());
    const readyTgt = await ensureBluetoothTargetReady(explicitName, explicitPort, true);
    if (!readyTgt.ok) return { ok: false, error: 'Bluetooth printer not paired or disconnected.' };
    const tgt = { name: readyTgt.name, port: readyTgt.port };
    try {
      const proto = resolveBtProtocol(tgt.name, cfg.protocol, true);
      const cols = Math.max(1, Math.min(3, Number(cfg.columns) || 1));
      const bumpTagCode = (code, idx) => {
        const s = String(code || 'GL-1024');
        if (idx === 0) return s;
        return /\d+$/.test(s) ? s.replace(/\d+$/, m => String(Number(m) + idx).padStart(m.length, '0')) : (s + '-' + (idx + 1));
      };
      const makeFallbackSample = (n) => ({
        tagCode: 'GL-TEST-0' + n,
        product: 'Gold Ring 916',
        printName: 'Gold Ring 916',
        metalType: 'Gold',
        purity: 91.6,
        grossWeight: 4.25,
        netWeight: 4.10,
        lessWeight: 0.15,
        wastage: 12,
        wastageMode: 'percent',
        makingRate: 450,
        pieces: 1,
        size: '16',
        huid: 'AB12CD',
        rate: 7850,
        totalAmount: 36500,
        tagDate: new Date().toISOString().slice(0, 10),
        counter: 'C1',
        model: 'TEST-' + proto.toUpperCase()
      });
      let rowSamples = [];
      if (Array.isArray(customSamples) && customSamples.length) {
        rowSamples = Array.from({ length: cols }, (_, idx) => {
          const src = customSamples[idx] || customSamples[0];
          const clone = Object.assign({}, src);
          delete clone._isPreviewSample;
          if (!customSamples[idx] && idx > 0) clone.tagCode = bumpTagCode(clone.tagCode, idx);
          return clone;
        });
      } else if (customSamples && typeof customSamples === 'object') {
        rowSamples = Array.from({ length: cols }, (_, idx) => {
          const clone = Object.assign({}, customSamples);
          delete clone._isPreviewSample;
          if (idx > 0) clone.tagCode = bumpTagCode(clone.tagCode, idx);
          return clone;
        });
      } else {
        const liveTags = (typeof rcDocs === 'function' ? rcDocs('retail-tagging')
          : (typeof db !== 'undefined' && Array.isArray(db?.retailDocuments) ? db.retailDocuments.filter(d => d && d.kind === 'retail-tagging') : []))
          .filter(t => t && (t.tagCode || t.productName || t.product))
          .slice(0, cols);
        if (liveTags.length) {
          rowSamples = Array.from({ length: cols }, (_, idx) => {
            const src = liveTags[idx] || liveTags[0];
            const clone = Object.assign({}, src);
            delete clone._isPreviewSample;
            if (!liveTags[idx] && idx > 0) clone.tagCode = bumpTagCode(clone.tagCode, idx);
            return clone;
          });
        } else {
          rowSamples = Array.from({ length: cols }, (_, idx) => makeFallbackSample(idx + 1));
        }
      }
      const testedProduct = String(rowSamples[0]?.printName || rowSamples[0]?.product || 'Sample Tag').trim();
      const testedCode = String(rowSamples[0]?.tagCode || '').trim();
      const { useHwX, useHwY } = resolveTagHwOffsetFlags(proto, cfg);
      const protoCfg = Object.assign({}, cfg, { printerName: tgt.name || cfg.printerName || '' });
      const renderCfg = (useHwY || useHwX) ? Object.assign({}, protoCfg, { _useHardwareOffsetX: useHwX, _useHardwareOffsetY: useHwY }) : protoCfg;
      const rendered = renderTagRowCanvas(rowSamples, renderCfg, false);
      const bytes = buildTagProtocolBytes(proto, rendered.canvas, rendered.totalWMm, rendered.totalHMm, protoCfg, true);
      const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
      const rowDesc = cols > 1
        ? ('1 Row ("' + testedProduct + '" · ' + cols + ' Side-by-Side · ' + rendered.totalWMm + '×' + rendered.totalHMm + 'mm)')
        : ('1 Test Tag ("' + testedProduct + '"' + (testedCode ? ' · ' + testedCode : '') + ' · ' + cfg.widthMm + '×' + cfg.heightMm + 'mm)');
      return res?.ok
        ? { ok: true, protocol: proto, testedProduct, testedCode, message: rowDesc + ' printed (' + proto.toUpperCase() + ') on ' + (tgt.name || 'Bluetooth') + '!' }
        : { ok: false, error: res?.error || 'Failed to print test tag on Bluetooth printer.' };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }

  async function directPrint(model, mode, template, printOpts = {}) {
    if (!THERMAL.has(template)) return false;
    const cfg = typeof pdfConfig === 'function' ? pdfConfig(mode) : {};
    const opts = resolveThermalSettings(cfg, mode, template, model);
    if (opts.printMode === 'browser') return false;
    const forceReprint = !!printOpts?.forceReprint;
    const now = Date.now();
    if (!forceReprint && now - lastPrintAt < 2500) return true;
    lastPrintAt = now;

    const devPref = getDevicePrinterPref();
    const tplStr = String(template || '');
    const explicitTplWidth = /58/.test(tplStr) ? 58 : (/80/.test(tplStr) ? 80 : 0);
    if (!explicitTplWidth && (devPref?.widthMm === 58 || devPref?.widthMm === 80)) opts.widthMm = devPref.widthMm;
    const jobSizeKey = (opts.widthMm === 58 || /58/.test(tplStr)) ? '58mm' : '80mm';
    // Never downgrade an explicit 80mm receipt/estimate job to a 58mm route (would shrink 72mm slip to 46mm!)
    const sizeRoute = devPref?.sizeRoutes?.[jobSizeKey] || cfg?.printerSizeRoutes?.[jobSizeKey]
      || (jobSizeKey === '58mm' ? (devPref?.sizeRoutes?.['80mm'] || cfg?.printerSizeRoutes?.['80mm']) : null) || null;
    // Strict guard: never route an 80mm/58mm receipt or Option A Estimation to a Tag Label printer (e.g. LD0801 / Seznik) or A4 printer!
    const tagPrinterName = devPref?.sizeRoutes?.['Tag']?.printerName || cfg?.printerSizeRoutes?.['Tag']?.printerName || '';
    const a4PrinterName = devPref?.sizeRoutes?.['A4']?.printerName || cfg?.printerSizeRoutes?.['A4']?.printerName || '';
    const isNonReceiptDevPref = !sizeRoute && devPref?.printerName && (
      devPref.printerName === tagPrinterName
      || devPref.printerName === a4PrinterName
      || /tag|label|barcode|seznik|ld08|detong|tsc|zebra/i.test(String(devPref.printerName))
    );
    const activeChannel = sizeRoute?.channel || (isNonReceiptDevPref ? 'auto' : (devPref?.channel || 'auto'));
    const targetPrinter = sizeRoute?.printerName || (isNonReceiptDevPref ? '' : devPref?.printerName) || opts.printerName;
    if (!explicitTplWidth && !devPref?.widthMm && sizeRoute) {
      if (devPref?.sizeRoutes?.['58mm']?.printerName === targetPrinter && !devPref?.sizeRoutes?.['80mm']) opts.widthMm = 58;
      else if (devPref?.sizeRoutes?.['80mm']?.printerName === targetPrinter) opts.widthMm = 80;
    }

    try {
      // 0A. EXCLUSIVE BLUETOOTH CHANNEL (Zero-Re-Pair Auto-Reconnect across Android SPP, Windows BT COM & Chrome Web Bluetooth!)
      if (activeChannel === 'bluetooth') {
        let btPort = sizeRoute?.port || devPref?.port || '';
        const readyBt = await ensureBluetoothTargetReady(targetPrinter, btPort, false);
        if (!readyBt.ok) {
          lastPrintAt = 0;
          notify('Bluetooth printer (' + (targetPrinter || 'Portable Thermal') + ') is offline. Turn ON printer or pair once in Windows/Phone Bluetooth Settings.', { forceModal: true, tone: 'danger', title: 'Connect Bluetooth Printer' });
          return true;
        }
        const resolvedName = readyBt.name || targetPrinter || _btDevice?.name || 'Thermal';
        btPort = readyBt.port || btPort;
        notify('Printing on Bluetooth (' + resolvedName + ')…');
        const canvas = await renderReceiptCanvas(model, mode, template, opts.widthMm);
        if (await printOverBluetooth(canvas, opts.widthMm, resolvedName, btPort)) {
          notify('Printed on Bluetooth (' + resolvedName + ')!');
          return true;
        }
        lastPrintAt = 0;
        notify('Bluetooth print failed. Check power/paper on ' + resolvedName + ' and retry.', { forceModal: true, tone: 'danger', title: 'Bluetooth Print Error' });
        return true;
      }

      // 0B. EXCLUSIVE USB CHANNEL (Per-User / Per-Device Toggle ON for USB)
      if (activeChannel === 'usb') {
        const st = await helperPrinterStatus(targetPrinter, false, 'usb');
        if (st.helperUp && st.online) {
          const pLabel = targetPrinter || 'USB Thermal Printer';
          notify('Sending receipt to USB printer (' + pLabel + ')…');
          const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
          const res = await sendToLocalHelper(targetPrinter, imageDataUrl, opts.widthMm, opts.driverProfile, forceReprint, !st.legacyHelper, 'usb');
          if (res && res.duplicateSkipped) { notify('Duplicate print prevented automatically.'); return true; }
          if (res && res.warning) { notify(res.warning, { forceModal: true, tone: 'danger', title: 'USB Printer Offline / Attention' }); return true; }
          if (!res?.offline) { notify('Printed on USB · ' + (res?.printer || pLabel)); return true; }
        }
        lastPrintAt = 0;
        notify('USB Printer "' + (targetPrinter || 'USB Thermal') + '" is OFFLINE or Print Helper is not running on this device.', { forceModal: true, tone: 'danger', title: 'USB Printer Offline' });
        return true;
      }

      // 1. Direct print if THIS PC has the selected LAN / Wi-Fi / USB printer ONLINE
      const st = await helperPrinterStatus(targetPrinter, false, activeChannel === 'lan' || activeChannel === 'wifi' ? activeChannel : '');
      if (st.helperUp && st.online) {
        const pLabel = targetPrinter || 'Default Thermal Printer';
        notify('Sending receipt to ' + pLabel + '…');
        const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
        const res = await sendToLocalHelper(targetPrinter, imageDataUrl, opts.widthMm, opts.driverProfile, forceReprint, !st.legacyHelper, activeChannel === 'lan' || activeChannel === 'wifi' ? activeChannel : '');
        if (res && res.offline) {
          // Went offline -> forward seamlessly to Cloud Print Station below!
        } else if (res && res.duplicateSkipped) {
          notify('Duplicate print prevented automatically.');
          return true;
        } else if (res && res.warning) {
          notify(res.warning, { forceModal: true, tone: 'danger', title: 'Printer Offline / Attention' });
          return true;
        } else {
          notify('Printed on ' + (res?.printer || pLabel));
          return true;
        }
      }

      // 2. Direct Bluetooth ESC/POS if paired to this Phone/Laptop (only in Auto mode — never hijack explicit LAN/Wi-Fi)
      if (activeChannel === 'auto' && _btChar && _btDevice?.gatt?.connected) {
        notify('Printing on Bluetooth printer (' + (_btDevice.name || 'Thermal') + ')…');
        const canvas = await renderReceiptCanvas(model, mode, template, opts.widthMm);
        if (await printOverBluetooth(canvas, opts.widthMm)) {
          notify('Printed on Bluetooth Printer!');
          return true;
        }
      }

      // 3. Instant non-blocking Cloud Print Relay -> Connected Printer Laptop picks it up within 2s!
      const cloudRelayEnabled = cfg.remotePrintFromMobile !== false;
      const signedIn = typeof client !== 'undefined' && !!client && typeof session !== 'undefined' && !!session;
      if (cloudRelayEnabled && signedIn) {
        notify('Sending receipt to Shop Print Station (' + (targetPrinter || '80mm Thermal Printer') + ')…');
        const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
        await queueRemotePrint(imageDataUrl, targetPrinter, opts.widthMm);
        notify('Sent to Shop Print Station!');
        return true;
      }

      if (opts.printMode === 'auto') {
        lastPrintAt = 0;
        return false;
      }
      throw new Error('Local print bridge is not running on this PC (127.0.0.1:17655). Start the Citizen helper or enable Mobile/Remote Print Bridge.');
    } catch (err) {
      lastPrintAt = 0;
      throw err;
    }
  }

  let stationBusy = false;
  const TAB_ID = 'tab-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  function acquireStationLease() {
    try {
      const raw = localStorage.getItem('gl_print_station_lease');
      const cur = raw ? JSON.parse(raw) : null;
      const now = Date.now();
      if (cur && cur.tab !== TAB_ID && (now - (cur.ts || 0)) < 6000) return false;
      localStorage.setItem('gl_print_station_lease', JSON.stringify({ tab: TAB_ID, ts: now }));
      return true;
    } catch (_) { return true; }
  }

  async function pollRemotePrintJobs(manual) {
    if (stationBusy) return;
    if (!manual && isMobileDevice()) return;
    if (!manual && getDeviceStationPref() === 'off') return;

    const cfgR = typeof pdfConfig === 'function' ? pdfConfig('retail') : {};
    const cfgW = typeof pdfConfig === 'function' ? pdfConfig('wholesale') : {};
    const enabled = (cfgR.remotePrintStation !== false) || (cfgW.remotePrintStation !== false);
    if (!enabled && !manual) return;
    if (!manual && !acquireStationLease()) return;

    const shopId = (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || (typeof session !== 'undefined' ? session?.user?.id : null);
    if (typeof client === 'undefined' || !client || typeof session === 'undefined' || !session || !shopId) {
      if (manual) notify('Sign in to check Print Station queue.');
      return;
    }

    stationBusy = true;
    try {
      const routesR = cfgR.printerRoutes && typeof cfgR.printerRoutes === 'object' ? cfgR.printerRoutes : {};
      const enabledRoutePrinters = Object.entries(routesR)
        .filter(([name, r]) => r && r.enabled && r.size !== 'Tag' && r.size !== 'A4' && !/seznik|ld08|detong|niimbot|phomemo/i.test(String(name || '')))
        .map(([name]) => name);
      const fallbackDefault = isSriRenugaShop(cfgR) ? 'CITIZEN CT-D150' : '';
      const shopPrinter = enabledRoutePrinters[0] || cfgR.thermalPrinterName || cfgW.thermalPrinterName || fallbackDefault;
      const candidates = [...new Set([...enabledRoutePrinters, cfgR.thermalPrinterName || '', cfgW.thermalPrinterName || '', fallbackDefault].filter(Boolean))];
      if (!candidates.length) candidates.push('');
      let st = null;
      let onlinePrinter = shopPrinter;
      for (const cand of candidates) {
        const probe = await helperPrinterStatus(cand, !!manual);
        if (!st) st = probe;
        if (!probe.helperUp) { st = probe; break; }
        if (probe.online) { st = probe; onlinePrinter = cand || probe.printer || ''; break; }
      }
      if (!st || !st.helperUp) {
        if (manual) notify('Goldleaf Print Helper is not running on this PC (127.0.0.1:17655).', { forceModal: true, tone: 'danger' });
        return;
      }
      if (!st.online) {
        if (manual) notify('Printer "' + (shopPrinter || 'Default Thermal') + '" is OFFLINE on this PC (' + (st.connectionType || 'USB / LAN') + '). This PC will not steal jobs.', { forceModal: true, tone: 'danger' });
        return;
      }

      const { data, error } = await client.from('goldleaf_print_jobs')
        .select('id,printer,image_data_url,width_mm,created_at')
        .eq('shop_id', shopId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(5);
      if (error) {
        if (manual) notify('Print queue error: ' + error.message, { forceModal: true, tone: 'danger' });
        return;
      }
      if (!Array.isArray(data) || !data.length) {
        if (manual) notify('Print Station ONLINE (' + (onlinePrinter || 'Thermal Printer') + ' · ' + (st.connectionType || 'Local') + (st.port ? ' ' + st.port : '') + ') — no pending jobs.');
        return;
      }

      const driverProf = cfgR.thermalDriverProfile || cfgW.thermalDriverProfile || 'auto';
      const nowMs = Date.now();
      for (const job of data) {
        if (hasClaimedJobLocally(job.id)) continue;
        // Auto-expire abandoned pending jobs older than 3 minutes so old failed tests never unexpectedly flood paper later
        const ageMs = job.created_at ? (nowMs - Date.parse(job.created_at)) : 0;
        if (!manual && ageMs > 3 * 60 * 1000) {
          markJobClaimedLocally(job.id);
          await client.from('goldleaf_print_jobs').update({ status: 'error', error_message: 'Expired (>3 min without Print Station)' }).eq('id', job.id).eq('shop_id', shopId);
          continue;
        }
        markJobClaimedLocally(job.id);
        const rawJobPrinter = String(job.printer || '');
        const lblMetaMatch = rawJobPrinter.match(/\s*\[GL_LABEL:(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)\]\s*$/i);
        const pName = (lblMetaMatch ? rawJobPrinter.replace(lblMetaMatch[0], '').trim() : rawJobPrinter) || onlinePrinter;
        const jobExtra = lblMetaMatch ? { isLabel: true, heightMm: Number(lblMetaMatch[2]) || 25 } : null;
        const jobW = lblMetaMatch ? (Number(lblMetaMatch[1]) || job.width_mm || 50) : (job.width_mm || 80);
        try {
          let res = await sendToLocalHelper(pName, job.image_data_url, jobW, driverProf, !!jobExtra?.isLabel, !st.legacyHelper, '', jobExtra);
          if (res && res.offline && pName !== onlinePrinter) {
            // If sender targeted an older USB printer name while LAN printer is online here, route cleanly!
            res = await sendToLocalHelper(onlinePrinter, job.image_data_url, jobW, driverProf, false, !st.legacyHelper, '', jobExtra);
          }
          if (res && res.offline) {
            // Printer went offline -> leave status='pending' for online laptop!
            break;
          }
          await client.from('goldleaf_print_jobs').update({ status: 'printed', printed_at: new Date().toISOString() }).eq('id', job.id).eq('shop_id', shopId);
          if (!res?.duplicateSkipped) notify('Printed remote job on ' + (res?.printer || pName || 'Thermal Printer'));
        } catch (jobErr) {
          await client.from('goldleaf_print_jobs').update({ status: 'error', error_message: String(jobErr?.message || jobErr) }).eq('id', job.id).eq('shop_id', shopId);
          notify('Print Station error: ' + String(jobErr?.message || jobErr), { forceModal: true, tone: 'danger' });
        }
      }
    } catch (_) {
    } finally {
      stationBusy = false;
    }
  }

  setInterval(() => pollRemotePrintJobs(false), 2000);
  window.addEventListener('load', () => {
    setTimeout(() => pollRemotePrintJobs(false), 1200);
    setTimeout(() => trySilentReconnectBluetooth().catch(() => {}), 1800);
  });
  window.addEventListener('goldleaf-v2-ready', () => setTimeout(() => pollRemotePrintJobs(false), 700));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      pollRemotePrintJobs(false);
      if (!_btChar || !_btDevice?.gatt?.connected) trySilentReconnectBluetooth().catch(() => {});
    }
  });

  async function listRecentCloudJobs(limit = 8) {
    const shopId = (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || (typeof session !== 'undefined' ? session?.user?.id : null);
    if (typeof client === 'undefined' || !client || !shopId) return { data: [], error: 'Not signed in' };
    try {
      let clearedAtMs = 0;
      try { clearedAtMs = Date.parse(localStorage.getItem('gl_cloud_queue_cleared_at_' + shopId) || '') || 0; } catch (_) {}
      const { data, error } = await client.from('goldleaf_print_jobs')
        .select('id,printer,width_mm,status,error_message,created_at,printed_at')
        .eq('shop_id', shopId)
        .order('created_at', { ascending: false })
        .limit(limit);
      const rows = Array.isArray(data) ? data.filter(j => {
        if (!clearedAtMs) return true;
        if (j.status === 'pending') return true;
        const t = Date.parse(j.created_at || '') || 0;
        return t > clearedAtMs;
      }) : [];
      return { data: rows, error: error ? error.message : null };
    } catch (e) {
      return { data: [], error: String(e?.message || e) };
    }
  }

  async function clearPendingCloudJobs() {
    const shopId = (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || (typeof session !== 'undefined' ? session?.user?.id : null);
    try { localStorage.removeItem(claimedJobsScopeKey()); } catch (_) {}
    const spoolRes = await clearLocalSpooler().catch(() => ({ ok: false, cleared: 0 }));
    if (typeof client === 'undefined' || !client || !shopId) return { ok: spoolRes.ok, clearedSpooler: spoolRes.cleared || 0, error: spoolRes.ok ? null : 'Not signed in' };
    try {
      // 1. Cancel any active pending jobs first (always allowed by RLS)
      await client.from('goldleaf_print_jobs')
        .update({ status: 'error', error_message: 'Cleared by Admin' })
        .eq('shop_id', shopId)
        .eq('status', 'pending');
      // 2. Also erase completed/error queue history rows if RLS permits DELETE
      await client.from('goldleaf_print_jobs')
        .delete()
        .eq('shop_id', shopId)
        .catch?.(() => {});
      // 3. Record clear cutoff so UI immediately shows a clean empty queue (0 jobs)
      try { localStorage.setItem('gl_cloud_queue_cleared_at_' + shopId, new Date().toISOString()); } catch (_) {}
      return { ok: true, clearedSpooler: spoolRes.cleared || 0 };
    } catch (e) {
      return { ok: false, error: String(e?.message || e) };
    }
  }

  async function printTagRowsOverNetworkOrUsb(rows, tagCfg, target = {}) {
    if (!Array.isArray(rows) || !rows.length) return { ok: false, error: 'No label rows to print.' };
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), tagCfg || {}), getDevicePrinterPref());
    const cols = Math.max(1, Math.min(3, Number(cfg.columns) || 1));
    const ch = String(target.channel || '').toLowerCase();
    const pName = String(target.printerName || '').trim();
    const isLan = ch === 'lan' || ch === 'wifi';
    const hasExplicitRawProto = String(cfg.protocol || 'auto').toLowerCase() !== 'auto';
    const proto = resolveBtProtocol(pName, cfg.protocol, true);
    const bytesToB64 = (u8) => {
      let s = '';
      for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
      return btoa(s);
    };
    const st = await helperPrinterStatus(pName, false, isLan ? ch : (ch === 'usb' ? 'usb' : ''));
    if (st.helperUp && st.online) {
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const rendered = renderTagRowCanvas(rows[rIdx], cfg, false);
        const imageDataUrl = rendered.canvas.toDataURL('image/png');
        let rawBase64 = '';
        if (isLan || (ch === 'usb' && hasExplicitRawProto)) {
          const { useHwX, useHwY } = resolveTagHwOffsetFlags(proto, cfg);
          const rawRendered = (useHwY || useHwX)
            ? renderTagRowCanvas(rows[rIdx], Object.assign({}, cfg, { _useHardwareOffsetX: useHwX, _useHardwareOffsetY: useHwY }), false)
            : rendered;
          rawBase64 = bytesToB64(buildTagProtocolBytes(proto, rawRendered.canvas, rawRendered.totalWMm, rawRendered.totalHMm, cfg, rIdx === rows.length - 1));
        }
        const res = await sendToLocalHelper(pName, imageDataUrl, rendered.totalWMm, 'auto', true, !st.legacyHelper, ch || 'usb', {
          isLabel: true,
          heightMm: rendered.totalHMm,
          protocol: hasExplicitRawProto ? proto : 'auto',
          rawBase64,
          docName: 'Goldleaf Tag Row ' + (rIdx + 1)
        });
        if (res && res.offline) return { ok: false, offline: true, error: 'Printer "' + (pName || ch.toUpperCase()) + '" went offline.' };
      }
      return { ok: true, mode: ch === 'wifi' ? 'Wi-Fi' : (ch === 'lan' ? 'LAN' : 'USB'), printer: pName || (st.printer || ch.toUpperCase()), rows: rows.length };
    }
    // Automatic Cloud Print Station Relay when printing from Phone/Tablet or secondary PC!
    const cfgR = typeof pdfConfig === 'function' ? pdfConfig('retail') : {};
    const signedIn = typeof client !== 'undefined' && !!client && typeof session !== 'undefined' && !!session;
    if (target.allowCloud !== false && cfgR.remotePrintFromMobile !== false && signedIn) {
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        const rendered = renderTagRowCanvas(rows[rIdx], cfg, false);
        const imageDataUrl = rendered.canvas.toDataURL('image/png');
        await queueRemotePrint(imageDataUrl, pName, rendered.totalWMm, {
          isLabel: true,
          widthMm: rendered.totalWMm,
          heightMm: rendered.totalHMm
        });
      }
      return { ok: true, mode: 'Cloud Print Station', printer: pName || 'Shop Label Printer', rows: rows.length };
    }
    return { ok: false, offline: true, error: (isLan ? 'Wi-Fi / LAN' : 'USB') + ' Tag Printer "' + (pName || 'Label Printer') + '" is OFFLINE or Print Helper (127.0.0.1:17655) is not running.' };
  }

  window.goldleafDirectPrint = {
    health: helperReady,
    status: helperPrinterStatus,
    listPrinters: listLocalPrinters,
    scanLan: scanLanPrinters,
    testLan: testLanPrinter,
    clearLocalSpooler,
    listRecentCloudJobs,
    clearPendingCloudJobs,
    print: directPrint,
    renderReceiptCanvas,
    pollRemote: pollRemotePrintJobs,
    connectBluetooth: connectBluetoothPrinter,
    reconnectBluetooth: trySilentReconnectBluetooth,
    listNativeBluetooth: listNativeAndroidBtDevices,
    hasNativeBluetooth: hasNativeAndroidBt,
    testBluetooth: testBluetoothPrinter,
    calibratePrinter: calibrateLabelPrinter,
    printTagsBluetooth: printTagsOverBluetooth,
    printTagRowsChannel: printTagRowsOverNetworkOrUsb,
    queueRemotePrint,
    renderTagCanvas,
    renderTagRowCanvas,
    computeHeadCropWindow,
    buildTagProtocolBytes,
    resolveBtProtocol,
    groupItemsIntoLabelRows,
    buildTagTextLines,
    buildFreeElementList,
    getTagLabelConfig,
    saveTagLabelConfig,
    TAG_LABEL_PRESETS,
    TAG_FIELD_DEFS,
    TAG_FONT_FAMILIES,
    bluetoothStatus: () => {
      const saved = loadSavedBleInfo();
      const pref = getDevicePrinterPref();
      const tagR = pref?.sizeRoutes?.Tag;
      const winCom = /^COM\d{1,3}$/i.test(String(tagR?.port || pref?.port || ''));
      const bleConn = !!(_btChar && _btDevice?.gatt?.connected);
      return {
        connected: bleConn || winCom,
        name: _btDevice?.name || (winCom ? (tagR?.printerName || pref?.printerName || '') : (saved?.name || '')),
        savedName: saved?.name || '',
        port: winCom ? String(tagR?.port || pref?.port || '').toUpperCase() : (bleConn ? 'Web Bluetooth (BLE)' : ''),
        autoReconnect: !!(saved?.id || winCom || hasNativeAndroidBt()),
        nativeAndroid: hasNativeAndroidBt()
      };
    },
    getDevicePrinterPref,
    setDevicePrinterPref,
    getDeviceStationPref,
    setDeviceStationPref,
    hasNativeLan,
    helperUrl: HELPER
  };
})();
