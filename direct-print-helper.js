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
  function getDeviceStationPref() {
    try { return localStorage.getItem(DEVICE_STATION_KEY) || 'auto'; } catch (_) { return 'auto'; }
  }
  function setDeviceStationPref(val) {
    try { localStorage.setItem(DEVICE_STATION_KEY, val); } catch (_) {}
  }

  // Cross-tab deduplication so multiple open browser tabs on the same laptop NEVER print the same job.id twice
  function hasClaimedJobLocally(jobId) {
    try {
      const map = JSON.parse(localStorage.getItem(CLAIMED_JOBS_KEY) || '{}') || {};
      return !!map[jobId];
    } catch (_) { return false; }
  }
  function markJobClaimedLocally(jobId) {
    try {
      const now = Date.now();
      const map = JSON.parse(localStorage.getItem(CLAIMED_JOBS_KEY) || '{}') || {};
      map[jobId] = now;
      // Prune entries older than 10 minutes
      for (const k of Object.keys(map)) {
        if (now - Number(map[k] || 0) > 600000) delete map[k];
      }
      localStorage.setItem(CLAIMED_JOBS_KEY, JSON.stringify(map));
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

  async function helperPrinterStatus(printerName, fresh = false) {
    if (isMobileDevice()) {
      return { helperUp: false, online: false, offline: true, isLan: false, lanSupport: false, connectionType: 'Mobile', port: '', jobCount: 0, warning: '', legacyHelper: false };
    }
    const target = String(printerName || 'CITIZEN CT-D150').trim() || 'CITIZEN CT-D150';
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), fresh ? 4500 : 3200);
    try {
      const url = HELPER + '/status?printer=' + encodeURIComponent(target) + (fresh ? '&fresh=1' : '');
      const res = await fetch(url, { cache: 'no-store', signal: ctl.signal });
      if (res.ok) {
        const d = await res.json().catch(() => null);
        if (d && d.ok !== false) {
          return {
            helperUp: true,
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
    if (isMobileDevice()) return null;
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
    if (isMobileDevice()) return { ok: false, error: 'LAN scan runs on a Windows laptop/desktop running Goldleaf Print Helper.', printers: [] };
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
    if (isMobileDevice()) return { ok: false, error: 'Run LAN Test Print from a Windows PC on the shop LAN.' };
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
    const widthMm = (template === 'thermal-58' || template === 'thermal-estimate-58' || cfg?.thermalSize === '2inch') ? 58 : 80;
    const defaultPrinter = isRenuga ? 'CITIZEN CT-D150' : '';
    let printerName = String(cfg?.thermalPrinterName || defaultPrinter || '').trim() || (isRenuga ? 'CITIZEN CT-D150' : '');
    // Respect Admin's per-printer Online Toggle & Document Assignment (printerRoutes)
    const routes = cfg?.printerRoutes;
    if (routes && typeof routes === 'object') {
      const docCat = resolveDocCategory(model, template);
      const assigned = Object.entries(routes).find(([, r]) => r && r.enabled && Array.isArray(r.docs) && r.docs.includes(docCat));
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

  function sharpenThermalEstimate(canvas) {
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    const w = canvas.width, h = canvas.height;
    const image = context.getImageData(0, 0, w, h);
    const pixels = image.data;
    // Confirmed +1 minute darker native-DPI threshold (185) + 0.16px stroke keeps crisp Consolas strokes
    // & double dividers razor-sharp across USB, LAN, and Mobile Cloud prints without ink bloating.
    for (let i = 0; i < pixels.length; i += 4) {
      const luminance = (299 * pixels[i] + 587 * pixels[i + 1] + 114 * pixels[i + 2]) / 1000;
      const val = luminance < 185 ? 0 : 255;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = val;
      pixels[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function renderReceiptCanvas(model, mode, template, widthMm = 80) {
    if (!(await ensureRasterizer())) throw new Error('Receipt renderer unavailable');
    const cfg = pdfConfig(mode);
    // Exact native Citizen 203-DPI print-head pixel width at scale:2 (272px*2 = 544 dots for 80mm, 184px*2 = 368 dots for 58mm)
    // Eliminates fractional resampling blur across Desktop Chrome, Mobile Chrome & Android APK!
    const cssW = widthMm === 58 ? 184 : 272;
    const sharpEstimate = mode === 'retail' && (model.kind === 'estimate' || template.startsWith('thermal-estimate-'));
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
      + '.gl-pdf-thermal,.pdf-thermal-ticket,.pdf-thermal-estimate-grid-80,.pdf-thermal-estimate-80,.pdf-thermal-estimate-58,.pdf-thermal-80,.pdf-thermal-58{display:block!important;position:relative!important;margin:0!important;width:' + cssW + 'px!important;max-width:' + cssW + 'px!important;height:auto!important;padding:0!important;border:' + (sharpEstimate ? '0' : '1.5px solid #000') + '!important;box-sizing:border-box!important;box-shadow:none!important;background:#fff!important;color:#000!important;overflow:hidden!important;}'
      + '.gl-pdf,.gl-pdf *{color:#000!important;-webkit-text-fill-color:#000!important;-webkit-text-stroke:0.16px #000!important;text-shadow:none!important;text-rendering:geometricPrecision!important}'
      + '.thermal-row,.thermal-item-main{gap:4px!important;align-items:baseline!important}'
      + '.thermal-row .thermal-right,.thermal-item-main .thermal-right,.thermal-item-amt-bottom .thermal-right{white-space:nowrap!important;flex-shrink:0!important}'
      + '.thermal-divider.is-single{border-top:1.3px dashed #000!important;height:0!important;margin:4px 0!important}'
      + '.thermal-divider.is-double{border-top:3.5px double #000!important;height:0!important;margin:5px 0!important}'
      + '.thermal-item-cols{border-top:1.3px dashed #000!important;border-bottom:1.3px dashed #000!important}'
      + '.thermal-items-head{border-bottom:1.3px solid #000!important}'
      + '.thermal-total-highlight,.grid80-top,.grid80-product-total,.grid80-summary-row.grid80-highlight,.est-plain-head,.est-plain-highlight{border-top-width:1.3px!important;border-bottom-width:1.3px!important;border-color:#000!important}'
      + '.grid80-meta,.grid80-plain-item,.grid80-sec-label,.est-plain-item,.est-plain-section{border-color:#000!important;border-width:1.3px!important}'
      + (sharpEstimate
        ? '.gl-pdf,.gl-pdf *,.gl-pdf b,.gl-pdf strong,.gl-pdf th,.gl-pdf td,.gl-pdf h1,.gl-pdf h2,.gl-pdf h3,.gl-pdf small,.gl-pdf span,.thermal-doc-title,.thermal-items-head,.thermal-item-main,.thermal-col-lbl,.thermal-col-val,.thermal-col-sub,.thermal-item-amt-bottom,.thermal-row,.thermal-rate-row,.thermal-bold,.thermal-total-highlight,.thermal-footer-text{font-family:Consolas,"Lucida Console",ui-monospace,SFMono-Regular,Menlo,monospace!important;font-variant-numeric:tabular-nums!important;color:#000!important;-webkit-text-fill-color:#000!important;font-weight:400!important;-webkit-text-stroke:0.16px #000!important;text-shadow:none!important;text-rendering:geometricPrecision!important;background-color:transparent!important}.gl-pdf{background-color:#fff!important}'
        : '.gl-pdf b,.gl-pdf strong,.thermal-title,.thermal-doc-title,.thermal-bold,.thermal-total-highlight{font-weight:700!important;-webkit-text-stroke:0.16px #000!important}')
      + '</style></head><body>' + pdfDocument(model, cfg, template) + '</body></html>');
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
      const canvas = await window.html2canvas(doc.body, { scale: 2, useCORS: true, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0, logging: false, width: cssW, height: Math.ceil(receiptHeight + 2) });
      sharpenThermalEstimate(canvas);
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
  function resolveBtProtocol(printerName, prefProto, isTag = false) {
    const p = String(prefProto || 'auto').toLowerCase();
    if (p === 'tspl' || p === 'escpos' || p === 'cpcl') return p;
    const nm = String(printerName || '').toLowerCase();
    if (/zebra|bixolon|hprt|cpcl/.test(nm)) return 'cpcl';
    if (isTag || /seznik|ld08|tsc|xprinter|xp-|everycom|tvs|label|barcode|munbyn|rongta|honeywell|niimbot/.test(nm)) return 'tspl';
    return 'escpos';
  }
  function canvasToMonoRows(canvas, dotW, invertForTspl = false) {
    const dotH = Math.max(1, Math.round(canvas.height * (dotW / Math.max(1, canvas.width))));
    const tmp = document.createElement('canvas');
    tmp.width = dotW; tmp.height = dotH;
    const ctx = tmp.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dotW, dotH);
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
            isDark = luma < 180;
          }
          // TSPL BITMAP: 0 = black dot, 1 = white; ESC/POS & CPCL: 1 = black dot, 0 = white
          if (invertForTspl ? !isDark : isDark) byte |= (0x80 >> bit);
        }
        data[ptr++] = byte;
      }
    }
    return { dotW, dotH, rowBytes, data };
  }
  function buildEscPosBytes(canvas, dotW, cut = true) {
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, false);
    const header = new Uint8Array([0x1B, 0x40, 0x1D, 0x76, 0x30, 0x00, rowBytes & 0xFF, (rowBytes >> 8) & 0xFF, dotH & 0xFF, (dotH >> 8) & 0xFF]);
    const footer = new Uint8Array(cut ? [0x0A, 0x0A, 0x1D, 0x56, 0x42, 0x00] : [0x0A, 0x0A]);
    const out = new Uint8Array(header.length + data.length + footer.length);
    out.set(header, 0);
    out.set(data, header.length);
    out.set(footer, header.length + data.length);
    return out;
  }
  function buildTsplBytes(canvas, wMm, hMm) {
    const dotW = Math.max(160, Math.floor((wMm * 8) / 8) * 8);
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, true);
    const enc = new TextEncoder();
    const head = enc.encode(
      'SIZE ' + wMm + ' mm,' + hMm + ' mm\r\n'
      + 'GAP 2 mm,0 mm\r\n'
      + 'DIRECTION 1\r\n'
      + 'DENSITY 10\r\n'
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
  function buildCpclBytes(canvas, wMm, hMm) {
    const dotW = Math.max(160, Math.floor((wMm * 8) / 8) * 8);
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, false);
    let hex = '';
    for (let i = 0; i < data.length; i++) hex += data[i].toString(16).padStart(2, '0').toUpperCase();
    const cmd = '! 0 200 200 ' + (dotH + 16) + ' 1\r\nPAGE-WIDTH ' + dotW + '\r\nEG ' + rowBytes + ' ' + dotH + ' 0 0 ' + hex + '\r\nGAP-SENSE\r\nFORM\r\nPRINT\r\n';
    return new TextEncoder().encode(cmd);
  }
  function resolveActiveBtTarget(explicitName, explicitPort) {
    const pref = getDevicePrinterPref();
    const sizeRoutes = pref?.sizeRoutes || {};
    const btRoute = Object.values(sizeRoutes).find(r => r && r.channel === 'bluetooth' && (!explicitName || r.printerName === explicitName))
      || Object.values(sizeRoutes).find(r => r && r.channel === 'bluetooth') || null;
    const name = explicitName || btRoute?.printerName || (_btDevice?.name) || pref?.printerName || '';
    const port = explicitPort || btRoute?.port || pref?.port || '';
    return { name, port, protocol: pref?.btProtocol || 'auto' };
  }
  async function sendBytesToBluetoothTarget(u8, explicitName, explicitPort) {
    const tgt = resolveActiveBtTarget(explicitName, explicitPort);
    // 1. Native Android Classic Bluetooth SPP (MAC address AA:BB:CC:DD:EE:FF)
    if (hasNativeAndroidBt() && /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(tgt.port || '').trim())) {
      return await printRawNativeAndroidBt(tgt.port.trim(), u8);
    }
    // 2. Windows Helper Bluetooth Serial COM port (COMx)
    if (/^COM\d{1,3}$/i.test(String(tgt.port || '').trim())) {
      return await printRawWindowsBtCom(tgt.port.trim().toUpperCase(), u8);
    }
    // 3. Chrome Web Bluetooth BLE
    if (_btChar && _btDevice?.gatt?.connected) {
      const CHUNK = 120;
      for (let off = 0; off < u8.length; off += CHUNK) {
        const slice = u8.slice(off, off + CHUNK);
        if (_btChar.properties.writeWithoutResponse) await _btChar.writeValueWithoutResponse(slice);
        else await _btChar.writeValue(slice);
      }
      return { ok: true, message: 'Printed via Web Bluetooth (' + (_btDevice.name || 'BLE') + ')' };
    }
    return { ok: false, error: 'Bluetooth printer not connected. Pair your printer in Settings -> Printer -> Bluetooth.' };
  }

  async function connectBluetoothPrinter() {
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
    if (!navigator.bluetooth) {
      notify('Direct Web Bluetooth requires Chrome. On Android App update to v5 for all Classic Bluetooth printers (Seznik, Rugtek, Everycom, Xprinter, etc.).', { forceModal: true, tone: 'danger' });
      return false;
    }
    const SERVICE_UUIDS = [
      '000018f0-0000-1000-8000-00805f9b34fb',
      '0000ff00-0000-1000-8000-00805f9b34fb',
      '0000ff01-0000-1000-8000-00805f9b34fb',
      '0000fff0-0000-1000-8000-00805f9b34fb',
      '0000fee7-0000-1000-8000-00805f9b34fb',
      '0000ae30-0000-1000-8000-00805f9b34fb',
      '0000af30-0000-1000-8000-00805f9b34fb',
      '0000ffe0-0000-1000-8000-00805f9b34fb',
      '49535343-fe7d-4ae5-8fa9-9fafd205e455',
      'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
      '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
      'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
      '00001101-0000-1000-8000-00805f9b34fb'
    ];
    try {
      const device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICE_UUIDS });
      const server = await device.gatt.connect();
      let writable = null;
      for (const suuid of SERVICE_UUIDS) {
        try {
          const svc = await server.getPrimaryService(suuid);
          const chars = await svc.getCharacteristics();
          writable = chars.find(c => c.properties.writeWithoutResponse || c.properties.write);
          if (writable) break;
        } catch (_) {}
      }
      if (!writable && typeof server.getPrimaryServices === 'function') {
        try {
          const allSvcs = await server.getPrimaryServices();
          for (const svc of allSvcs) {
            const chars = await svc.getCharacteristics().catch(() => []);
            writable = chars.find(c => c.properties.writeWithoutResponse || c.properties.write);
            if (writable) break;
          }
        } catch (_) {}
      }
      if (!writable) throw new Error('Device paired via BLE but no writable print service found — if this is a Classic Bluetooth SPP printer (e.g. Seznik LD0801), pair it in Windows/Android Bluetooth Settings and use Scan All 4 Channels.');
      _btDevice = device;
      _btChar = writable;
      device.addEventListener('gattserverdisconnected', () => { _btChar = null; });
      notify('Bluetooth Printer Connected: ' + (device.name || 'Thermal Printer'));
      return true;
    } catch (err) {
      if (!/cancel/i.test(String(err?.message || ''))) {
        notify('Bluetooth connect failed: ' + String(err?.message || err), { forceModal: true, tone: 'danger' });
      }
      return false;
    }
  }

  async function printOverBluetooth(canvas, widthMm = 80, explicitName = '', explicitPort = '') {
    const tgt = resolveActiveBtTarget(explicitName, explicitPort);
    const proto = resolveBtProtocol(tgt.name, tgt.protocol, false);
    const dotW = widthMm <= 60 ? 384 : 576;
    const bytes = proto === 'tspl'
      ? buildTsplBytes(canvas, widthMm <= 60 ? 50 : 72, Math.max(25, Math.round((canvas.height / Math.max(1, canvas.width)) * (widthMm <= 60 ? 50 : 72))))
      : proto === 'cpcl'
        ? buildCpclBytes(canvas, widthMm <= 60 ? 50 : 72, Math.max(25, Math.round((canvas.height / Math.max(1, canvas.width)) * (widthMm <= 60 ? 50 : 72))))
        : buildEscPosBytes(canvas, dotW, true);
    const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
    return !!res?.ok;
  }

  async function sendToLocalHelper(printer, imageDataUrl, widthMm, driverProfile, forceReprint = false, requireOnline = true) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    try {
      const res = await fetch(HELPER + '/print', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: ctl.signal,
        body: JSON.stringify({
          printer: printer || '',
          driverProfile: driverProfile || 'auto',
          imageDataUrl,
          widthMm: widthMm || 80,
          cut: true,
          forceReprint: !!forceReprint,
          requireOnline: !!requireOnline
        })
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

  // Proven plain INSERT (no .select().single() RLS traps!) — returns immediately in <300ms
  async function queueRemotePrint(imageDataUrl, printerName, widthMm) {
    const shopId = (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || (typeof session !== 'undefined' ? session?.user?.id : null);
    if (typeof client === 'undefined' || !client || typeof session === 'undefined' || !session || !shopId) {
      throw new Error('Sign in to send print jobs to your Shop Print Station.');
    }
    const { error } = await client.from('goldleaf_print_jobs').insert({
      shop_id: shopId,
      printer: printerName || 'CITIZEN CT-D150',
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
    const empty = { channel: 'auto', activeChannel: 'lan', printerName: '', connectionType: '', port: '', widthMm: 0, tagSizePreset: '50x25', tagWidthMm: 50, tagHeightMm: 25, btProtocol: 'auto', sizeRoutesConfigured: false, sizeRoutes: {} };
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
        tagWidthMm: Math.max(20, Math.min(100, Number(parsed?.tagWidthMm) || 50)),
        tagHeightMm: Math.max(15, Math.min(100, Number(parsed?.tagHeightMm) || 25)),
        btProtocol: ['auto', 'tspl', 'escpos', 'cpcl'].includes(parsed?.btProtocol) ? parsed.btProtocol : 'auto',
        sizeRoutesConfigured: !!parsed?.sizeRoutesConfigured,
        sizeRoutes: sanitizeSizeRoutes(parsed?.sizeRoutes)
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
        tagWidthMm: Math.max(20, Math.min(100, Number(merged.tagWidthMm) || 50)),
        tagHeightMm: Math.max(15, Math.min(100, Number(merged.tagHeightMm) || 25)),
        btProtocol: ['auto', 'tspl', 'escpos', 'cpcl'].includes(merged.btProtocol) ? merged.btProtocol : 'auto',
        sizeRoutesConfigured: !!merged.sizeRoutesConfigured,
        sizeRoutes: sanitizeSizeRoutes(merged.sizeRoutes !== undefined ? merged.sizeRoutes : prev.sizeRoutes)
      };
      localStorage.setItem(getDevicePrinterScopeKey(), JSON.stringify(clean));
      return clean;
    } catch (_) {
      return { channel: 'auto', activeChannel: 'lan', printerName: '', connectionType: '', port: '', widthMm: 0, tagSizePreset: '50x25', tagWidthMm: 50, tagHeightMm: 25, btProtocol: 'auto', sizeRoutesConfigured: false, sizeRoutes: {} };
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
  async function printTagsOverBluetooth(items, tagOpts = {}) {
    if (!Array.isArray(items) || !items.length) return { ok: false, error: 'No tags to print.' };
    const tgt = resolveActiveBtTarget(tagOpts.printerName || '', tagOpts.port || '');
    const hasDirectTarget = (hasNativeAndroidBt() && /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(tgt.port || '')))
      || /^COM\d{1,3}$/i.test(String(tgt.port || ''))
      || !!(_btChar && _btDevice?.gatt?.connected);
    if (!hasDirectTarget) {
      const ok = await connectBluetoothPrinter();
      if (!ok) return { ok: false, error: 'Bluetooth printer not paired or disconnected. Open Settings -> Printer -> Bluetooth.' };
    }
    const pref = getDevicePrinterPref();
    const wMm = Math.max(20, Math.min(100, Number(tagOpts.widthMm || pref.tagWidthMm) || 50));
    const hMm = Math.max(15, Math.min(100, Number(tagOpts.heightMm || pref.tagHeightMm) || 25));
    const dotW = Math.max(160, Math.floor((wMm * 8) / 8) * 8);
    const dotH = Math.max(120, Math.round(hMm * 8));
    const proto = resolveBtProtocol(tgt.name, pref.btProtocol, true);
    const shop = String((typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_name : window.goldleafContext?.shop_name) || 'GOLDLEAF').toUpperCase();
    try {
      notify('Printing ' + items.length + ' tag(s) (' + wMm + '×' + hMm + 'mm · ' + proto.toUpperCase() + ') on ' + (tgt.name || 'Bluetooth Printer') + '…');
      for (let i = 0; i < items.length; i++) {
        const t = items[i] || {};
        const c = document.createElement('canvas');
        c.width = dotW; c.height = dotH;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, dotW, dotH);
        ctx.fillStyle = '#000000';
        const pad = 8;
        const headH = Math.max(24, Math.round(dotH * 0.19));
        ctx.font = 'bold ' + Math.max(14, Math.round(headH * 0.68)) + 'px Consolas, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(shop.slice(0, Math.floor(dotW / 14)), pad, headH - 4);
        ctx.textAlign = 'right';
        ctx.fillText(String(t.tagCode || ''), dotW - pad, headH - 4);
        ctx.fillRect(pad, headH, dotW - pad * 2, 2);
        const qrSize = Math.min(dotH - headH - pad * 2 - 4, Math.round(dotW * 0.36));
        const qrX = pad, qrY = headH + 6;
        try {
          if (typeof window.QRCode === 'function') {
            const qBox = document.createElement('div');
            qBox.style.cssText = 'position:fixed;left:-9999px;top:-9999px';
            document.body.appendChild(qBox);
            new window.QRCode(qBox, { text: String(t.tagCode || 'GL-TAG'), width: qrSize, height: qrSize, colorDark: '#000000', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M });
            const qCan = qBox.querySelector('canvas');
            if (qCan) ctx.drawImage(qCan, qrX, qrY, qrSize, qrSize);
            qBox.remove();
          }
        } catch (_) {}
        const tx = qrX + qrSize + 10;
        const isSil = t.metalType === 'Silver' || /silver/i.test(String(t.product || ''));
        const fSz = Math.max(14, Math.round((dotH - headH) * 0.16));
        ctx.textAlign = 'left';
        ctx.font = 'bold ' + (fSz + 2) + 'px Consolas, monospace';
        ctx.fillText(String(t.printName || t.product || 'Jewellery').slice(0, 18), tx, qrY + fSz + 2);
        ctx.font = 'bold ' + fSz + 'px Consolas, monospace';
        const gw = (Number(t.grossWeight) || 0).toFixed(3);
        const nw = (Number(t.netWeight ?? t.grossWeight) || 0).toFixed(3);
        ctx.fillText('GW:' + gw + 'g  NW:' + nw + 'g', tx, qrY + fSz * 2 + 8);
        const metaLine = (t.metalType || 'Gold') + (isSil ? '' : (' ' + (Number(t.purity) || 92) + '%')) + (Number(t.pieces) > 1 ? (' · ' + t.pieces + 'pcs') : '') + (t.size ? (' · Sz:' + t.size) : '');
        ctx.font = Math.max(13, fSz - 1) + 'px Consolas, monospace';
        ctx.fillText(metaLine.slice(0, 22), tx, qrY + fSz * 3 + 14);
        if (t.huid) ctx.fillText('HUID: ' + String(t.huid).slice(0, 14), tx, qrY + fSz * 4 + 18);
        else if (Number(t.rate) > 0) ctx.fillText('Rs.' + Math.round(Number(t.rate)) + '/g', tx, qrY + fSz * 4 + 18);
        const bytes = proto === 'tspl' ? buildTsplBytes(c, wMm, hMm) : (proto === 'cpcl' ? buildCpclBytes(c, wMm, hMm) : buildEscPosBytes(c, dotW, i === items.length - 1));
        const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
        if (!res?.ok) return { ok: false, error: res?.error || 'Bluetooth tag print failed.' };
      }
      notify('Printed ' + items.length + ' tag(s) (' + wMm + '×' + hMm + 'mm · ' + proto.toUpperCase() + ') on ' + (tgt.name || 'Bluetooth Printer') + '!');
      return { ok: true, count: items.length };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }
  async function testBluetoothPrinter(widthMm = 50, shopName = 'Goldleaf ERP', explicitName = '', explicitPort = '') {
    const pref = getDevicePrinterPref();
    const tgt = resolveActiveBtTarget(explicitName, explicitPort);
    const hasDirectTarget = (hasNativeAndroidBt() && /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(tgt.port || '')))
      || /^COM\d{1,3}$/i.test(String(tgt.port || ''))
      || !!(_btChar && _btDevice?.gatt?.connected);
    if (!hasDirectTarget) {
      const ok = await connectBluetoothPrinter();
      if (!ok) return { ok: false, error: 'Bluetooth printer not paired or disconnected.' };
    }
    try {
      const wMm = Math.max(30, Math.min(80, Number(pref.tagWidthMm) || 50));
      const hMm = Math.max(20, Math.min(60, Number(pref.tagHeightMm) || 25));
      const proto = resolveBtProtocol(tgt.name, pref.btProtocol, true);
      const c = document.createElement('canvas');
      c.width = Math.max(240, Math.floor((wMm * 8) / 8) * 8);
      c.height = Math.max(160, Math.round(hMm * 8));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px Consolas, monospace';
      ctx.fillText(String(shopName || 'Goldleaf ERP').slice(0, 22), c.width / 2, 34);
      ctx.fillRect(10, 44, c.width - 20, 2);
      ctx.font = 'bold 16px Consolas, monospace';
      ctx.fillText('BT TEST OK (' + proto.toUpperCase() + ')', c.width / 2, 76);
      ctx.font = '14px Consolas, monospace';
      ctx.fillText(String(tgt.name || 'Bluetooth').slice(0, 24), c.width / 2, 108);
      ctx.fillText(new Date().toLocaleTimeString('en-IN'), c.width / 2, 138);
      const bytes = proto === 'tspl' ? buildTsplBytes(c, wMm, hMm) : (proto === 'cpcl' ? buildCpclBytes(c, wMm, hMm) : buildEscPosBytes(c, c.width, true));
      const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
      return res?.ok ? { ok: true, message: 'Test printed (' + proto.toUpperCase() + ') on ' + (tgt.name || 'Bluetooth') + '!' } : { ok: false, error: res?.error || 'Failed to print test on Bluetooth printer.' };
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
    if (devPref?.widthMm === 58 || devPref?.widthMm === 80) opts.widthMm = devPref.widthMm;
    const jobSizeKey = (opts.widthMm === 58 || /58/.test(String(template || ''))) ? '58mm' : '80mm';
    const sizeRoute = devPref?.sizeRoutes?.[jobSizeKey] || cfg?.printerSizeRoutes?.[jobSizeKey]
      || devPref?.sizeRoutes?.[jobSizeKey === '80mm' ? '58mm' : '80mm'] || cfg?.printerSizeRoutes?.[jobSizeKey === '80mm' ? '58mm' : '80mm'] || null;
    const activeChannel = sizeRoute?.channel || devPref?.channel || 'auto';
    const targetPrinter = sizeRoute?.printerName || devPref?.printerName || opts.printerName;
    if (!devPref?.widthMm && sizeRoute) {
      if (devPref?.sizeRoutes?.['58mm']?.printerName === targetPrinter && !devPref?.sizeRoutes?.['80mm']) opts.widthMm = 58;
      else if (devPref?.sizeRoutes?.['80mm']?.printerName === targetPrinter) opts.widthMm = 80;
    }

    try {
      // 0A. EXCLUSIVE BLUETOOTH CHANNEL (Supports Android Native SPP, Windows BT COM & Chrome Web Bluetooth BLE!)
      if (activeChannel === 'bluetooth') {
        const btPort = sizeRoute?.port || devPref?.port || '';
        const hasTarget = (hasNativeAndroidBt() && /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(btPort)))
          || /^COM\d{1,3}$/i.test(String(btPort))
          || !!(_btChar && _btDevice?.gatt?.connected);
        if (!hasTarget) {
          lastPrintAt = 0;
          notify('Bluetooth printer (' + (targetPrinter || 'Portable Thermal') + ') is selected but not connected. Open Settings -> Printer -> Bluetooth to scan & pair.', { forceModal: true, tone: 'danger', title: 'Connect Bluetooth Printer' });
          return true;
        }
        notify('Printing on Bluetooth printer (' + (targetPrinter || _btDevice?.name || 'Thermal') + ')…');
        const canvas = await renderReceiptCanvas(model, mode, template, opts.widthMm);
        if (await printOverBluetooth(canvas, opts.widthMm, targetPrinter, btPort)) {
          notify('Printed on Bluetooth Printer (' + (targetPrinter || _btDevice?.name || 'Thermal') + ')!');
          return true;
        }
        lastPrintAt = 0;
        notify('Bluetooth print failed. Check power/paper on ' + (targetPrinter || _btDevice?.name || 'Bluetooth printer') + ' and retry.', { forceModal: true, tone: 'danger', title: 'Bluetooth Print Error' });
        return true;
      }

      // 0B. EXCLUSIVE USB CHANNEL (Per-User / Per-Device Toggle ON for USB)
      if (activeChannel === 'usb') {
        const st = await helperPrinterStatus(targetPrinter, false);
        if (st.helperUp && st.online) {
          const pLabel = targetPrinter || 'USB Thermal Printer';
          notify('Sending receipt to USB printer (' + pLabel + ')…');
          const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
          const res = await sendToLocalHelper(targetPrinter, imageDataUrl, opts.widthMm, opts.driverProfile, forceReprint, !st.legacyHelper);
          if (res && res.duplicateSkipped) { notify('Duplicate print prevented automatically.'); return true; }
          if (res && res.warning) { notify(res.warning, { forceModal: true, tone: 'danger', title: 'USB Printer Offline / Attention' }); return true; }
          if (!res?.offline) { notify('Printed on USB · ' + pLabel); return true; }
        }
        lastPrintAt = 0;
        notify('USB Printer "' + (targetPrinter || 'USB Thermal') + '" is OFFLINE or Print Helper is not running on this device.', { forceModal: true, tone: 'danger', title: 'USB Printer Offline' });
        return true;
      }

      // 1. Direct print if THIS PC has the selected LAN / Wi-Fi / USB printer ONLINE
      const st = await helperPrinterStatus(targetPrinter, false);
      if (st.helperUp && st.online) {
        const pLabel = targetPrinter || 'Default Thermal Printer';
        notify('Sending receipt to ' + pLabel + '…');
        const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
        const res = await sendToLocalHelper(targetPrinter, imageDataUrl, opts.widthMm, opts.driverProfile, forceReprint, !st.legacyHelper);
        if (res && res.offline) {
          // Went offline -> forward seamlessly to Cloud Print Station below!
        } else if (res && res.duplicateSkipped) {
          notify('Duplicate print prevented automatically.');
          return true;
        } else if (res && res.warning) {
          notify(res.warning, { forceModal: true, tone: 'danger', title: 'Printer Offline / Attention' });
          return true;
        } else {
          notify('Printed on ' + pLabel);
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
        notify('Sending receipt to Laptop Print Station (' + (targetPrinter || 'CITIZEN CT-D150') + ')…');
        const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
        await queueRemotePrint(imageDataUrl, targetPrinter, opts.widthMm);
        notify('Sent to Laptop Print Station!');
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
      const enabledRoutePrinters = Object.entries(routesR).filter(([, r]) => r && r.enabled).map(([name]) => name);
      const shopPrinter = enabledRoutePrinters[0] || cfgR.thermalPrinterName || cfgW.thermalPrinterName || 'CITIZEN CT-D150';
      const candidates = [...new Set([...enabledRoutePrinters, cfgR.thermalPrinterName || '', cfgW.thermalPrinterName || '', 'CITIZEN CT-D150'].filter(Boolean))];
      let st = null;
      let onlinePrinter = shopPrinter;
      for (const cand of candidates) {
        const probe = await helperPrinterStatus(cand, !!manual);
        if (!st) st = probe;
        if (!probe.helperUp) { st = probe; break; }
        if (probe.online) { st = probe; onlinePrinter = cand; break; }
      }
      if (!st || !st.helperUp) {
        if (manual) notify('Goldleaf Citizen Print Helper is not running on this PC (127.0.0.1:17655).', { forceModal: true, tone: 'danger' });
        return;
      }
      if (!st.online) {
        if (manual) notify('Printer "' + shopPrinter + '" is OFFLINE on this PC (' + (st.connectionType || 'USB / LAN') + '). This PC will not steal jobs.', { forceModal: true, tone: 'danger' });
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
        if (manual) notify('Print Station ONLINE (' + onlinePrinter + ' · ' + (st.connectionType || 'Local') + (st.port ? ' ' + st.port : '') + ') — no pending jobs.');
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
          await client.from('goldleaf_print_jobs').update({ status: 'error', error_message: 'Expired (>3 min without Print Station)' }).eq('id', job.id);
          continue;
        }
        markJobClaimedLocally(job.id);
        const pName = job.printer || onlinePrinter;
        try {
          let res = await sendToLocalHelper(pName, job.image_data_url, job.width_mm || 80, driverProf, false, !st.legacyHelper);
          if (res && res.offline && pName !== onlinePrinter) {
            // If sender targeted an older USB printer name while LAN printer is online here, route cleanly!
            res = await sendToLocalHelper(onlinePrinter, job.image_data_url, job.width_mm || 80, driverProf, false, !st.legacyHelper);
          }
          if (res && res.offline) {
            // Printer went offline -> leave status='pending' for online laptop!
            break;
          }
          await client.from('goldleaf_print_jobs').update({ status: 'printed', printed_at: new Date().toISOString() }).eq('id', job.id);
          if (!res?.duplicateSkipped) notify('Printed remote job on ' + (res?.printer || pName));
        } catch (jobErr) {
          await client.from('goldleaf_print_jobs').update({ status: 'error', error_message: String(jobErr?.message || jobErr) }).eq('id', job.id);
          notify('Print Station error: ' + String(jobErr?.message || jobErr), { forceModal: true, tone: 'danger' });
        }
      }
    } catch (_) {
    } finally {
      stationBusy = false;
    }
  }

  setInterval(() => pollRemotePrintJobs(false), 2000);
  window.addEventListener('load', () => setTimeout(() => pollRemotePrintJobs(false), 1200));
  window.addEventListener('goldleaf-v2-ready', () => setTimeout(() => pollRemotePrintJobs(false), 700));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pollRemotePrintJobs(false); });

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
    try { localStorage.removeItem(CLAIMED_JOBS_KEY); } catch (_) {}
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
    pollRemote: pollRemotePrintJobs,
    connectBluetooth: connectBluetoothPrinter,
    listNativeBluetooth: listNativeAndroidBtDevices,
    hasNativeBluetooth: hasNativeAndroidBt,
    testBluetooth: testBluetoothPrinter,
    printTagsBluetooth: printTagsOverBluetooth,
    bluetoothStatus: () => ({ connected: !!(_btChar && _btDevice?.gatt?.connected), name: _btDevice?.name || '', nativeAndroid: hasNativeAndroidBt() }),
    getDevicePrinterPref,
    setDevicePrinterPref,
    getDeviceStationPref,
    setDeviceStationPref,
    helperUrl: HELPER
  };
})();
