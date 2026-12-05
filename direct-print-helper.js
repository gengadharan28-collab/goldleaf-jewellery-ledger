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
  const TAG_LABEL_PRESETS = [
    { id: '50x25', label: '50 × 25 mm · Single (1/row)', w: 50, h: 25, layout: 'standard', columns: 1, colGap: 2 },
    { id: '25x15_2up', label: '25 × 15 mm · Side-by-Side (2/row · 52mm roll)', w: 25, h: 15, layout: 'standard', columns: 2, colGap: 2 },
    { id: '22x12_2up', label: '22 × 12 mm · Side-by-Side (2/row · 46mm roll)', w: 22, h: 12, layout: 'standard', columns: 2, colGap: 2 },
    { id: '35x20_2up', label: '35 × 20 mm · Side-by-Side (2/row · 72mm roll)', w: 35, h: 20, layout: 'standard', columns: 2, colGap: 2 },
    { id: '38x25_2up', label: '38 × 25 mm · Side-by-Side (2/row · 78mm roll)', w: 38, h: 25, layout: 'standard', columns: 2, colGap: 2 },
    { id: '40x25_2up', label: '40 × 25 mm · Side-by-Side (2/row · 82mm roll)', w: 40, h: 25, layout: 'standard', columns: 2, colGap: 2 },
    { id: '50x25_2up', label: '50 × 25 mm · Side-by-Side (2/row · 102mm roll)', w: 50, h: 25, layout: 'standard', columns: 2, colGap: 2 },
    { id: '81x12', label: '81 × 12 mm · Jewellery Rat-Tail (1/row)', w: 81, h: 12, layout: 'dumbbell', columns: 1, colGap: 2 },
    { id: '70x15', label: '70 × 15 mm · Jewellery Dumbbell (1/row)', w: 70, h: 15, layout: 'dumbbell', columns: 1, colGap: 2 },
    { id: '55x12', label: '55 × 12 mm · Ring / Stud Tail (1/row)', w: 55, h: 12, layout: 'dumbbell', columns: 1, colGap: 2 },
    { id: '38x25', label: '38 × 25 mm · Compact Single (1/row)', w: 38, h: 25, layout: 'standard', columns: 1, colGap: 2 },
    { id: '40x30', label: '40 × 30 mm · Square Barcode (1/row)', w: 40, h: 30, layout: 'standard', columns: 1, colGap: 2 },
    { id: '40x25', label: '40 × 25 mm · Mini Single (1/row)', w: 40, h: 25, layout: 'standard', columns: 1, colGap: 2 },
    { id: '40x20', label: '40 × 20 mm · Slim Sticker (1/row)', w: 40, h: 20, layout: 'standard', columns: 1, colGap: 2 },
    { id: '50x30', label: '50 × 30 mm · Detail Tag (1/row)', w: 50, h: 30, layout: 'standard', columns: 1, colGap: 2 },
    { id: '58x40', label: '58 × 40 mm · 2-Inch Large (1/row)', w: 58, h: 40, layout: 'standard', columns: 1, colGap: 2 },
    { id: '80x30', label: '80 × 30 mm · 3-Inch Wide (1/row)', w: 80, h: 30, layout: 'standard', columns: 1, colGap: 2 }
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
    { key: 'model', label: 'Model / Reference', def: false }
  ];
  function defaultTagLabelConfig() {
    const fields = {};
    TAG_FIELD_DEFS.forEach(f => { fields[f.key] = !!f.def; });
    return {
      preset: '50x25',
      widthMm: 50,
      heightMm: 25,
      columns: 1,
      columnGapMm: 2,
      singleTagFillRow: false,
      layout: 'auto',
      protocol: 'auto',
      mediaType: 'gap',
      gapMm: 2,
      darkness: 10,
      rotation: 0,
      offsetXMm: 0,
      offsetYMm: 0,
      codeType: 'qr',
      codePos: 'left',
      codeScale: 100,
      fontFamily: 'Consolas, monospace',
      fontScale: 100,
      headerFontScale: 100,
      totalFontScale: 115,
      contentScale: 100,
      lineSpacing: 1.15,
      boldAll: false,
      italic: false,
      uppercase: false,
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
      shopShortName: '',
      footerText: '',
      fields
    };
  }
  const TAG_FONT_FAMILIES = [
    { id: 'Consolas, monospace', label: 'Consolas Mono (Sharpest Thermal)' },
    { id: 'Arial, Helvetica, sans-serif', label: 'Arial Sans (Clean Modern)' },
    { id: '"Arial Black", Impact, sans-serif', label: 'Arial Black (Ultra Bold)' },
    { id: 'Verdana, Geneva, sans-serif', label: 'Verdana (Wide Clear)' },
    { id: 'Georgia, "Times New Roman", serif', label: 'Georgia Serif (Jewellery Classic)' },
    { id: '"Trebuchet MS", sans-serif', label: 'Trebuchet MS (Sleek Condensed)' },
    { id: '"Courier New", monospace', label: 'Courier New (Typewriter)' },
    { id: 'Tahoma, sans-serif', label: 'Tahoma (Compact Crisp)' }
  ];
  function sanitizeTagLabelConfig(raw, fallbackDev) {
    const base = defaultTagLabelConfig();
    const src = (raw && typeof raw === 'object') ? raw : {};
    const dev = (fallbackDev && typeof fallbackDev === 'object') ? fallbackDev : {};
    const preset = String(src.preset || dev.tagSizePreset || base.preset);
    const pObj = TAG_LABEL_PRESETS.find(x => x.id === preset);
    const wMm = Math.max(15, Math.min(100, Number(src.widthMm ?? (pObj ? pObj.w : dev.tagWidthMm)) || base.widthMm));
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
    const colGapMm = Math.max(0, Math.min(10, Number(src.columnGapMm ?? (pObj ? pObj.colGap : 2)) || 0));
    return {
      preset,
      widthMm: wMm,
      heightMm: hMm,
      columns: cols,
      columnGapMm: colGapMm,
      singleTagFillRow: !!src.singleTagFillRow,
      layout: ['auto', 'standard', 'dumbbell'].includes(src.layout) ? src.layout : 'auto',
      protocol: validProtos.includes(rawProto) ? rawProto : 'auto',
      mediaType: ['gap', 'continuous', 'blackmark'].includes(src.mediaType) ? src.mediaType : 'gap',
      gapMm: Math.max(0, Math.min(10, Number(src.gapMm ?? 2) || 0)),
      darkness: Math.max(1, Math.min(15, Math.round(Number(src.darkness ?? 10) || 10))),
      rotation: [0, 90, 180, 270].includes(Number(src.rotation)) ? Number(src.rotation) : 0,
      offsetXMm: Math.max(-10, Math.min(10, Number(src.offsetXMm ?? 0) || 0)),
      offsetYMm: Math.max(-10, Math.min(10, Number(src.offsetYMm ?? 0) || 0)),
      codeType: ['qr', 'barcode', 'both', 'none'].includes(src.codeType) ? src.codeType : 'qr',
      codePos: ['left', 'right'].includes(src.codePos) ? src.codePos : 'left',
      codeScale: Math.max(60, Math.min(130, Math.round(Number(src.codeScale ?? 100) || 100))),
      fontFamily: String(src.fontFamily || 'Consolas, monospace').slice(0, 60),
      fontScale: Math.max(70, Math.min(140, Math.round(Number(src.fontScale ?? 100) || 100))),
      headerFontScale: Math.max(70, Math.min(140, Math.round(Number(src.headerFontScale ?? 100) || 100))),
      totalFontScale: Math.max(80, Math.min(160, Math.round(Number(src.totalFontScale ?? 115) || 115))),
      contentScale: Math.max(60, Math.min(130, Math.round(Number(src.contentScale ?? 100) || 100))),
      lineSpacing: Math.max(0.95, Math.min(1.45, Number(src.lineSpacing ?? 1.15) || 1.15)),
      boldAll: !!src.boldAll,
      italic: !!src.italic,
      uppercase: !!src.uppercase,
      textAlign: ['left', 'center', 'right'].includes(src.textAlign) ? src.textAlign : 'left',
      borderStyle: ['none', 'thin', 'thick', 'rounded'].includes(src.borderStyle) ? src.borderStyle : 'none',
      headerStyle: ['line', 'dashed', 'inverted', 'none'].includes(src.headerStyle) ? src.headerStyle : 'line',
      topLine: !!src.topLine,
      bottomLine: !!src.bottomLine,
      showCodeDivider: !!src.showCodeDivider,
      rowDividers: !!src.rowDividers,
      prefixGw: String(src.prefixGw !== undefined ? src.prefixGw : 'GW:').slice(0, 10),
      prefixNw: String(src.prefixNw !== undefined ? src.prefixNw : 'NW:').slice(0, 10),
      prefixHuid: String(src.prefixHuid !== undefined ? src.prefixHuid : 'HUID:').slice(0, 12),
      shopShortName: String(src.shopShortName || '').slice(0, 32),
      footerText: String(src.footerText || '').slice(0, 40),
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
    return sanitizeTagLabelConfig(cloudRaw, dev);
  }
  function saveTagLabelConfig(patch, syncCloud = true) {
    const cur = getTagLabelConfig();
    const merged = Object.assign({}, cur, patch || {});
    if (patch && patch.fields && typeof patch.fields === 'object') {
      merged.fields = Object.assign({}, cur.fields, patch.fields);
    }
    const clean = sanitizeTagLabelConfig(merged, getDevicePrinterPref());
    setDevicePrinterPref({
      tagSizePreset: clean.preset,
      tagWidthMm: clean.widthMm,
      tagHeightMm: clean.heightMm,
      btProtocol: clean.protocol
    });
    if (syncCloud) {
      try {
        if (typeof db !== 'undefined' && db) {
          const baseRetail = (typeof pdfConfig === 'function' ? pdfConfig('retail') : (db.pdfSettings?.retail || {}));
          db.pdfSettings = Object.assign({}, db.pdfSettings || {}, {
            retail: Object.assign({}, baseRetail, {
              tagLabelConfig: clean,
              updatedAt: new Date().toISOString()
            })
          });
          if (typeof save === 'function') save();
        }
      } catch (_) {}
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
    // Seznik LD0801 / DeTong / DothanTech / WePrint / Newyes pocket labelers use native DothanTech 0x1F raster (NOT TSPL!)
    if (/seznik|ld08|ld-08|detong|dothan|dp2|dp3|dtp|weprint|newyes/.test(nm)) return 'detong';
    if (/zebra|zd\d|zq\d|gk\d|gx\d|zpl/.test(nm)) return 'zpl';
    if (/bixolon|hprt|urovo|cpcl/.test(nm)) return 'cpcl';
    if (/tsc|xprinter|xp-|everycom|tvs|munbyn|rongta|honeywell|rugtek|shreyans|godex|argox|cl-s|cl-e|bar-?code|label/.test(nm)) return 'tspl';
    return isTag ? 'escpos-label' : 'escpos';
  }
  function canvasToMonoRows(canvas, dotW, invertForTspl = false, threshold = 185) {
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
  function buildEscPosLabelBytes(canvas, wMm, hMm, opts = {}) {
    const dotW = Math.max(120, Math.floor((wMm * 8) / 8) * 8);
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, false);
    const media = String(opts.mediaType || 'gap');
    const header = new Uint8Array([0x1B, 0x40, 0x1D, 0x76, 0x30, 0x00, rowBytes & 0xFF, (rowBytes >> 8) & 0xFF, dotH & 0xFF, (dotH >> 8) & 0xFF]);
    // Gap/blackmark label mode uses GS FF (0x1D 0x0C) to stop cleanly at the next label gap without wasting blank tags!
    const footer = media === 'continuous'
      ? new Uint8Array([0x1B, 0x4A, 28])
      : new Uint8Array([0x1D, 0x0C]);
    const out = new Uint8Array(header.length + data.length + footer.length);
    out.set(header, 0);
    out.set(data, header.length);
    out.set(footer, header.length + data.length);
    return out;
  }
  function dtEncodeShort(v) {
    return v >= 192 ? [((v >>> 8) | 0xC0) & 0xFF, v & 0xFF] : [v & 0xFF];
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
    const dotW = Math.max(120, Math.floor((wMm * 8) / 8) * 8);
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, false, 192);
    const media = String(opts.mediaType || 'gap');
    const paperType = media === 'continuous' ? 0 : (media === 'blackmark' ? 2 : 1);
    const density = Math.max(1, Math.min(15, Math.round(Number(opts.darkness ?? 10) || 10)));
    const gapMm = Math.max(0, Math.min(10, Math.round(Number(opts.gapMm ?? 2) || 2)));
    const cmds = [];
    // Configure media type, darkness & gap spacing per DothanTech / Seznik LD0801 LPAPI protocol
    cmds.push(...dtBuildCmd(0x42, [paperType]));
    cmds.push(...dtBuildCmd(0x43, [density]));
    if (paperType === 1) cmds.push(...dtBuildCmd(0x45, [gapMm]));
    const pageKey = (Date.now() & 0xFFFF);
    cmds.push(...dtBuildCmd(0x20, [(pageKey >> 8) & 0xFF, pageKey & 0xFF, 0, 0, 0, 0, 0, 0]));
    cmds.push(...dtBuildCmd(0x27, [...dtEncodeShort(rowBytes), 1]));
    let lastRow = null, lastKey = '', repeat = 0;
    const flushRow = () => {
      if (!lastRow) return;
      let offset = 0;
      while (offset < lastRow.length && lastRow[offset] === 0) offset++;
      const trimmed = lastRow.slice(offset);
      cmds.push(...dtBuildCmd(0x21, [...dtEncodeShort(repeat - 1), ...dtEncodeShort(offset), ...trimmed]));
    };
    for (let y = 0; y < dotH; y++) {
      const row = [];
      const base = y * rowBytes;
      for (let bx = 0; bx < rowBytes; bx++) row.push(data[base + bx]);
      const key = row.join(',');
      if (key === lastKey) {
        repeat++;
      } else {
        flushRow();
        lastRow = row;
        lastKey = key;
        repeat = 1;
      }
    }
    flushRow();
    cmds.push(...dtBuildCmd(0x28, []));
    return new Uint8Array(cmds);
  }
  function buildTsplBytes(canvas, wMm, hMm, opts = {}) {
    const dotW = Math.max(120, Math.floor((wMm * 8) / 8) * 8);
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, true);
    const media = String(opts.mediaType || 'gap');
    const gapMm = Math.max(0, Math.min(10, Number(opts.gapMm ?? 2) || 2));
    const density = Math.max(1, Math.min(15, Math.round(Number(opts.darkness ?? 10) || 10)));
    const gapCmd = media === 'continuous'
      ? 'GAP 0 mm,0 mm\r\n'
      : (media === 'blackmark' ? ('BLINE ' + gapMm + ' mm,0 mm\r\n') : ('GAP ' + gapMm + ' mm,0 mm\r\n'));
    const enc = new TextEncoder();
    const head = enc.encode(
      'SIZE ' + wMm + ' mm,' + hMm + ' mm\r\n'
      + gapCmd
      + 'SPEED 3\r\n'
      + 'DENSITY ' + density + '\r\n'
      + 'DIRECTION 1,0\r\n'
      + 'REFERENCE 0,0\r\n'
      + 'SET TEAR ON\r\n'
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
    const dotW = Math.max(120, Math.floor((wMm * 8) / 8) * 8);
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, false);
    let hex = '';
    for (let i = 0; i < data.length; i++) hex += data[i].toString(16).padStart(2, '0').toUpperCase();
    const media = String(opts.mediaType || 'gap');
    const sense = media === 'continuous' ? '' : 'GAP-SENSE\r\nFORM\r\n';
    const cmd = '! 0 200 200 ' + dotH + ' 1\r\nPAGE-WIDTH ' + dotW + '\r\nEG ' + rowBytes + ' ' + dotH + ' 0 0 ' + hex + '\r\n' + sense + 'PRINT\r\n';
    return new TextEncoder().encode(cmd);
  }
  function buildZplBytes(canvas, wMm, hMm, opts = {}) {
    const dotW = Math.max(120, Math.floor((wMm * 8) / 8) * 8);
    const { dotH, rowBytes, data } = canvasToMonoRows(canvas, dotW, false);
    let hex = '';
    for (let i = 0; i < data.length; i++) hex += data[i].toString(16).padStart(2, '0').toUpperCase();
    const total = data.length;
    const zplDark = Math.max(5, Math.min(30, Math.round((Number(opts.darkness ?? 10) || 10) * 2)));
    const cmd = '^XA^PW' + dotW + '^LL' + dotH + '^SD' + zplDark + '^FO0,0^GFA,' + total + ',' + total + ',' + rowBytes + ',' + hex + '^FS^PQ1^XZ\r\n';
    return new TextEncoder().encode(cmd);
  }
  function buildTagProtocolBytes(proto, canvas, wMm, hMm, opts = {}, isLast = true) {
    if (proto === 'detong') return buildDetongBytes(canvas, wMm, hMm, opts);
    if (proto === 'tspl') return buildTsplBytes(canvas, wMm, hMm, opts);
    if (proto === 'cpcl') return buildCpclBytes(canvas, wMm, hMm, opts);
    if (proto === 'zpl') return buildZplBytes(canvas, wMm, hMm, opts);
    if (proto === 'escpos') return buildEscPosBytes(canvas, Math.max(120, Math.floor((wMm * 8) / 8) * 8), isLast);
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
    // 3. Chrome Web Bluetooth BLE (safe paced chunking prevents buffer overflow & blank label waste!)
    if (_btChar && _btDevice?.gatt?.connected) {
      const useNoResp = !!_btChar.properties.writeWithoutResponse && !_btChar.properties.write;
      const CHUNK = useNoResp ? 80 : 120;
      const DELAY = useNoResp ? 14 : 8;
      for (let off = 0; off < u8.length; off += CHUNK) {
        const slice = u8.slice(off, Math.min(off + CHUNK, u8.length));
        if (useNoResp) await _btChar.writeValueWithoutResponse(slice);
        else await _btChar.writeValue(slice);
        if (off + CHUNK < u8.length) await new Promise(r => setTimeout(r, DELAY));
      }
      await new Promise(r => setTimeout(r, 120));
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
      '00001101-0000-1000-8000-00805f9b34fb'
    ];
    try {
      const device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICE_UUIDS });
      const server = await device.gatt.connect();
      let writable = null;
      const pickBestWriteChar = (chars) =>
        chars.find(c => /0000ff02|2af1|ffe1/i.test(String(c.uuid || '')) && (c.properties.write || c.properties.writeWithoutResponse))
        || chars.find(c => c.properties.write)
        || chars.find(c => c.properties.writeWithoutResponse)
        || null;
      for (const suuid of SERVICE_UUIDS) {
        try {
          const svc = await server.getPrimaryService(suuid);
          const chars = await svc.getCharacteristics();
          writable = pickBestWriteChar(chars);
          if (writable) break;
        } catch (_) {}
      }
      if (!writable && typeof server.getPrimaryServices === 'function') {
        try {
          const allSvcs = await server.getPrimaryServices();
          for (const svc of allSvcs) {
            const chars = await svc.getCharacteristics().catch(() => []);
            writable = pickBestWriteChar(chars);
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
    const wMm = widthMm <= 60 ? 50 : 72;
    const hMm = Math.max(25, Math.round((canvas.height / Math.max(1, canvas.width)) * wMm));
    const bytes = proto === 'escpos'
      ? buildEscPosBytes(canvas, dotW, true)
      : buildTagProtocolBytes(proto, canvas, wMm, hMm, getTagLabelConfig(), true);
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
        tagWidthMm: Math.max(15, Math.min(100, Number(parsed?.tagWidthMm) || 50)),
        tagHeightMm: Math.max(10, Math.min(100, Number(parsed?.tagHeightMm) || 25)),
        btProtocol: ['auto', 'detong', 'tspl', 'escpos-label', 'cpcl', 'zpl', 'escpos'].includes(parsed?.btProtocol) ? parsed.btProtocol : 'auto',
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
        tagWidthMm: Math.max(15, Math.min(100, Number(merged.tagWidthMm) || 50)),
        tagHeightMm: Math.max(10, Math.min(100, Number(merged.tagHeightMm) || 25)),
        btProtocol: ['auto', 'detong', 'tspl', 'escpos-label', 'cpcl', 'zpl', 'escpos'].includes(merged.btProtocol) ? merged.btProtocol : 'auto',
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
  function drawCode128OnCanvas(ctx, rawText, x, y, maxW, barH) {
    const clean = String(rawText || 'GL-TAG').replace(/[^\x20-\x7E]/g, '').slice(0, 24) || 'GL-TAG';
    const codes = [104]; // Start B
    let checksum = 104;
    for (let i = 0; i < clean.length; i++) {
      const val = clean.charCodeAt(i) - 32;
      codes.push(val);
      checksum += val * (i + 1);
    }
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
    const modPx = Math.max(1, Math.floor((maxW - 8) / Math.max(1, totalModules)));
    const actualW = totalModules * modPx;
    let curX = Math.round(x + Math.max(0, (maxW - actualW) / 2));
    ctx.fillStyle = '#000000';
    for (let i = 0; i < widths.length; i++) {
      const wPx = widths[i] * modPx;
      if (i % 2 === 0) ctx.fillRect(curX, y, wPx, barH);
      curX += wPx;
    }
    return actualW;
  }
  function drawQrDirectOnCanvas(ctx, text, x, y, sizePx) {
    if (!text || typeof window.QRCode !== 'function') return false;
    try {
      const dummy = document.createElement('div');
      const qr = new window.QRCode(dummy, {
        text: String(text).trim(),
        width: sizePx,
        height: sizePx,
        colorDark: '#000000',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.M
      });
      const model = qr && qr._oQRCode;
      if (model) {
        const count = model.getModuleCount();
        const padMods = 1;
        const cell = sizePx / (count + padMods * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, sizePx, sizePx);
        ctx.fillStyle = '#000000';
        for (let r = 0; r < count; r++) {
          for (let c = 0; c < count; c++) {
            if (model.isDark(r, c)) {
              ctx.fillRect(
                Math.floor(x + (c + padMods) * cell),
                Math.floor(y + (r + padMods) * cell),
                Math.ceil(cell),
                Math.ceil(cell)
              );
            }
          }
        }
        return true;
      }
      const qCan = dummy.querySelector('canvas');
      if (qCan) { ctx.drawImage(qCan, x, y, sizePx, sizePx); return true; }
    } catch (_) {}
    return false;
  }
  function buildTagTextLines(t, cfg) {
    const f = cfg.fields || {};
    const lines = [];
    const isSil = t.metalType === 'Silver' || /silver/i.test(String(t.product || ''));
    const tx = s => cfg.uppercase ? String(s || '').toUpperCase() : String(s || '');
    const pGw = cfg.prefixGw !== undefined ? cfg.prefixGw : 'GW:';
    const pNw = cfg.prefixNw !== undefined ? cfg.prefixNw : 'NW:';
    const pHuid = cfg.prefixHuid !== undefined ? cfg.prefixHuid : 'HUID:';
    if (f.product) {
      const nm = String(t.printName || t.product || 'Jewellery').trim();
      if (nm) lines.push({ text: tx(nm), bold: true, lg: true });
    }
    const wtParts = [];
    if (f.grossWeight) wtParts.push(pGw + (Number(t.grossWeight) || 0).toFixed(3) + 'g');
    if (f.netWeight) wtParts.push(pNw + (Number(t.netWeight ?? t.grossWeight) || 0).toFixed(3) + 'g');
    if (wtParts.length) lines.push({ text: tx(wtParts.join('  ')), bold: true });
    const extraWt = [];
    if (f.lessWeight && Number(t.lessWeight) > 0) extraWt.push('LW:' + Number(t.lessWeight).toFixed(3) + 'g');
    if (f.wastage && Number(t.wastage) > 0) extraWt.push('VA:' + Number(t.wastage) + (t.wastageMode === 'grams' ? 'g' : '%'));
    if (f.makingCharge && Number(t.makingRate) > 0) extraWt.push('MC:' + Math.round(Number(t.makingRate)));
    if (extraWt.length) lines.push({ text: tx(extraWt.join(' ')), bold: false });
    const meta = [];
    if (f.metalPurity) meta.push((t.metalType || 'Gold') + (isSil ? '' : (' ' + (Number(t.purity) || 91.6) + '%')));
    if (f.pieces && Number(t.pieces) > 0) meta.push(Number(t.pieces) + 'pc');
    if (f.size && t.size) meta.push('Sz:' + String(t.size).trim());
    if (meta.length) lines.push({ text: tx(meta.join(' · ')), bold: false });
    if (f.huid && t.huid) lines.push({ text: tx(pHuid + String(t.huid).trim()), bold: true });
    const priceParts = [];
    if (f.rate && Number(t.rate) > 0) priceParts.push('Rs.' + Math.round(Number(t.rate)) + '/g');
    if (f.totalAmount && Number(t.totalAmount) > 0) priceParts.push('Amt:Rs.' + Math.round(Number(t.totalAmount)));
    if (priceParts.length) lines.push({ text: tx(priceParts.join(' · ')), bold: true, isTotal: true });
    const misc = [];
    if (f.model && (t.model || t.reference1)) misc.push(String(t.model || t.reference1).trim());
    if (f.location && (t.counter || t.tray || t.location)) misc.push(String(t.counter || t.tray || t.location).trim());
    if (f.tagDate && t.tagDate) misc.push(String(t.tagDate).slice(0, 10));
    if (misc.length) lines.push({ text: tx(misc.join(' · ')), bold: false });
    if (cfg.footerText) lines.push({ text: tx(String(cfg.footerText).trim()), bold: false });
    return lines;
  }
  function renderTagCanvas(item, cfgOverride, skipTransform = false) {
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), cfgOverride || {}), getDevicePrinterPref());
    const t = item || {};
    const wMm = cfg.widthMm;
    const hMm = cfg.heightMm;
    const dotW = Math.max(96, Math.floor((wMm * 8) / 8) * 8);
    const dotH = Math.max(72, Math.round(hMm * 8));
    const base = document.createElement('canvas');
    base.width = dotW; base.height = dotH;
    const ctx = base.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dotW, dotH);
    ctx.fillStyle = '#000000';
    ctx.textBaseline = 'top';

    const f = cfg.fields || {};
    const fontFam = cfg.fontFamily || 'Consolas, monospace';
    const mkFont = (sz, isBold) => (cfg.italic ? 'italic ' : '') + ((cfg.boldAll || isBold) ? 'bold ' : '') + sz + 'px ' + fontFam;
    const shopRaw = String(cfg.shopShortName || (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_name : window.goldleafContext?.shop_name) || 'GOLDLEAF').trim();
    const shop = cfg.uppercase ? shopRaw.toUpperCase() : shopRaw.toUpperCase();
    const tagCode = String(t.tagCode || 'GL-1001').trim();
    const scale = (cfg.fontScale || 100) / 100;
    const headScale = (cfg.headerFontScale || 100) / 100;
    const codeScale = (cfg.codeScale || 100) / 100;
    const lineSp = cfg.lineSpacing || 1.15;
    const isDumbbell = cfg.layout === 'dumbbell' || (cfg.layout === 'auto' && (wMm / Math.max(1, hMm)) >= 3.2);
    const lines = buildTagTextLines(t, cfg);
    const fitText = (txt, maxPx) => {
      let s = String(txt || '');
      if (ctx.measureText(s).width <= maxPx) return s;
      while (s.length > 2 && ctx.measureText(s + '..').width > maxPx) s = s.slice(0, -1);
      return s;
    };

    // Optional outer border frame + dynamic top/bottom lines
    const bInset = cfg.borderStyle === 'none' ? 0 : (cfg.borderStyle === 'thick' ? 4 : 2);
    if (cfg.borderStyle !== 'none') {
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = cfg.borderStyle === 'thick' ? 3 : 1.5;
      if (cfg.borderStyle === 'rounded' && typeof ctx.roundRect === 'function') {
        ctx.beginPath();
        ctx.roundRect(2, 2, dotW - 4, dotH - 4, 8);
        ctx.stroke();
      } else {
        ctx.strokeRect(2, 2, dotW - 4, dotH - 4);
      }
    }
    if (cfg.topLine) ctx.fillRect(bInset + 2, bInset + 2, dotW - (bInset + 2) * 2, 2);
    if (cfg.bottomLine) ctx.fillRect(bInset + 2, dotH - bInset - 4, dotW - (bInset + 2) * 2, 2);

    if (isDumbbell) {
      // Jewellery Rat-Tail / Dumbbell Tag: Printable area on left ~68% split into 2 fold faces (right ~32% is loop tail)
      const printW = Math.round(dotW * 0.68);
      const faceW = Math.floor(printW / 2) - 4;
      const pad = 4 + bInset;
      let cy = pad;
      const f1Lines = [];
      if (f.shopName) f1Lines.push({ text: shop, bold: true });
      lines.slice(0, 4).forEach(l => f1Lines.push(l));
      const f1Size = Math.max(9, Math.min(18, Math.round(((dotH - pad * 2) / Math.max(2, f1Lines.length)) * 0.82 * scale)));
      f1Lines.forEach(l => {
        ctx.font = mkFont(f1Size, l.bold);
        ctx.textAlign = 'left';
        ctx.fillText(fitText(l.text, faceW - pad * 2), pad, cy);
        cy += Math.round(f1Size * lineSp);
      });
      ctx.fillRect(faceW + 2, 4, 1, dotH - 8);
      const x2 = faceW + 7;
      if (cfg.codeType === 'qr' || cfg.codeType === 'both') {
        const qSz = Math.max(24, Math.min(dotH - 8, Math.round(faceW * 0.44 * codeScale)));
        drawQrDirectOnCanvas(ctx, tagCode, x2, Math.max(4, Math.floor((dotH - qSz) / 2)), qSz);
        const tx2 = x2 + qSz + 4;
        const maxTx2 = Math.max(24, faceW - qSz - 8);
        let y2 = pad;
        const f2Size = Math.max(9, Math.min(16, Math.round(dotH * 0.2 * scale)));
        if (f.tagCode) {
          ctx.font = mkFont(f2Size, true);
          ctx.fillText(fitText(tagCode, maxTx2), tx2, y2);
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
        drawCode128OnCanvas(ctx, tagCode, x2, 4, faceW - 6, bH);
        if (f.tagCode) {
          const f2Size = Math.max(9, Math.round(dotH * 0.22 * scale));
          ctx.font = mkFont(f2Size, true);
          ctx.textAlign = 'center';
          ctx.fillText(fitText(tagCode, faceW - 6), x2 + Math.floor((faceW - 6) / 2), bH + 6);
          ctx.textAlign = 'left';
        }
      } else {
        let y2 = pad;
        const f2Size = Math.max(9, Math.round(dotH * 0.22 * scale));
        if (f.tagCode) {
          ctx.font = mkFont(f2Size, true);
          ctx.fillText(fitText(tagCode, faceW - 6), x2, y2);
          y2 += Math.round(f2Size * lineSp);
        }
        lines.slice(2, 5).forEach(l => {
          if (y2 + f2Size > dotH - 2) return;
          ctx.font = mkFont(Math.max(8, f2Size - 1), l.bold);
          ctx.fillText(fitText(l.text, faceW - 6), x2, y2);
          y2 += Math.round(f2Size * lineSp);
        });
      }
    } else {
      // Standard Rectangular Label Layout (auto-scales cleanly from tiny 22×12mm side-by-side up to 80×30mm!)
      const pad = Math.max(3, Math.round(Math.min(dotW, dotH) * 0.032)) + bInset;
      let bodyTop = pad + (cfg.topLine ? 3 : 0);
      if (f.shopName || f.tagCode) {
        const headFont = Math.max(9, Math.min(26, Math.round(dotH * 0.135 * headScale)));
        const hBarH = headFont + 5;
        if (cfg.headerStyle === 'inverted') {
          ctx.fillStyle = '#000000';
          ctx.fillRect(bInset + 1, bodyTop - 1, dotW - (bInset + 1) * 2, hBarH + 2);
          ctx.fillStyle = '#ffffff';
        } else {
          ctx.fillStyle = '#000000';
        }
        ctx.font = mkFont(headFont, true);
        const hY = cfg.headerStyle === 'inverted' ? (bodyTop + 1) : bodyTop;
        if (f.shopName && f.tagCode) {
          ctx.textAlign = 'left';
          ctx.fillText(fitText(shop, Math.round((dotW - pad * 2) * 0.56)), pad, hY);
          ctx.textAlign = 'right';
          ctx.fillText(fitText(tagCode, Math.round((dotW - pad * 2) * 0.42)), dotW - pad, hY);
        } else if (f.shopName) {
          ctx.textAlign = cfg.textAlign === 'center' ? 'center' : (cfg.textAlign === 'right' ? 'right' : 'left');
          const hx = cfg.textAlign === 'center' ? dotW / 2 : (cfg.textAlign === 'right' ? dotW - pad : pad);
          ctx.fillText(fitText(shop, dotW - pad * 2), hx, hY);
        } else {
          ctx.textAlign = cfg.textAlign === 'center' ? 'center' : (cfg.textAlign === 'right' ? 'right' : 'left');
          const hx = cfg.textAlign === 'center' ? dotW / 2 : (cfg.textAlign === 'right' ? dotW - pad : pad);
          ctx.fillText(fitText(tagCode, dotW - pad * 2), hx, hY);
        }
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        if (cfg.headerStyle === 'inverted') {
          bodyTop = bodyTop + hBarH + 4;
        } else if (cfg.headerStyle === 'line') {
          bodyTop = bodyTop + headFont + 3;
          ctx.fillRect(pad, bodyTop, dotW - pad * 2, 1.5);
          bodyTop += 3;
        } else if (cfg.headerStyle === 'dashed') {
          bodyTop = bodyTop + headFont + 3;
          ctx.save();
          ctx.strokeStyle = '#000000';
          ctx.setLineDash([4, 3]);
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(pad, bodyTop + 0.5); ctx.lineTo(dotW - pad, bodyTop + 0.5); ctx.stroke();
          ctx.restore();
          bodyTop += 4;
        } else {
          bodyTop = bodyTop + headFont + 3;
        }
      }

      let bodyBottom = dotH - pad - (cfg.bottomLine ? 3 : 0);
      if (cfg.codeType === 'barcode' || cfg.codeType === 'both') {
        const barH = Math.max(16, Math.round((bodyBottom - bodyTop) * (cfg.codeType === 'both' ? 0.28 : 0.34) * Math.min(1.25, codeScale)));
        const barY = bodyBottom - barH;
        drawCode128OnCanvas(ctx, tagCode, pad, barY, dotW - pad * 2, barH);
        bodyBottom = barY - 3;
      }

      const availH = Math.max(20, bodyBottom - bodyTop);
      let textLeft = pad;
      let textRight = dotW - pad;
      if (cfg.codeType === 'qr' || cfg.codeType === 'both') {
        const qrSize = Math.max(28, Math.min(availH - 2, Math.round(dotW * 0.35 * codeScale)));
        const qrY = bodyTop + Math.max(0, Math.floor((availH - qrSize) / 2));
        if (cfg.codePos === 'right') {
          const qrX = dotW - pad - qrSize;
          drawQrDirectOnCanvas(ctx, tagCode, qrX, qrY, qrSize);
          if (cfg.showCodeDivider) ctx.fillRect(qrX - 3, bodyTop + 1, 1.5, availH - 2);
          textRight = qrX - (cfg.showCodeDivider ? 7 : 5);
        } else {
          drawQrDirectOnCanvas(ctx, tagCode, pad, qrY, qrSize);
          if (cfg.showCodeDivider) ctx.fillRect(pad + qrSize + 3, bodyTop + 1, 1.5, availH - 2);
          textLeft = pad + qrSize + (cfg.showCodeDivider ? 8 : 5);
        }
      }

      const textMaxW = Math.max(30, textRight - textLeft);
      const lineCount = Math.max(1, lines.length);
      const stepY = Math.floor(availH / lineCount);
      const baseFont = Math.max(8, Math.min(28, Math.round(Math.min(stepY * 0.84, dotH * 0.15) * scale)));
      const totMult = (cfg.totalFontScale || 115) / 100;
      let cy = bodyTop + Math.max(0, Math.floor((availH - lineCount * Math.round(baseFont * lineSp)) / 2));
      const drawX = cfg.textAlign === 'center' ? (textLeft + textMaxW / 2) : (cfg.textAlign === 'right' ? textRight : textLeft);
      ctx.textAlign = cfg.textAlign || 'left';
      lines.forEach((l, li) => {
        if (cy + 7 > bodyBottom) return;
        const sz = l.isTotal
          ? Math.max(9, Math.min(34, Math.round(baseFont * totMult)))
          : (l.lg ? Math.min(30, Math.round(baseFont * 1.07)) : baseFont);
        ctx.font = mkFont(sz, l.bold);
        ctx.fillText(fitText(l.text, textMaxW), drawX, cy);
        cy += Math.round(sz * lineSp);
        if (cfg.rowDividers && li < lines.length - 1 && cy < bodyBottom - 2) {
          ctx.fillRect(textLeft, cy - 1, textMaxW, 1);
          cy += 2;
        }
      });
      ctx.textAlign = 'left';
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

  function renderTagRowCanvas(rowItems, cfgOverride, showPreviewGuides = false) {
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), cfgOverride || {}), getDevicePrinterPref());
    const cols = Math.max(1, Math.min(3, Number(cfg.columns) || 1));
    const colGapMm = cols > 1 ? Math.max(0, Math.min(10, Number(cfg.columnGapMm ?? 2) || 0)) : 0;
    const wMm = cfg.widthMm;
    const hMm = cfg.heightMm;
    const totalWMm = Number((wMm * cols + colGapMm * (cols - 1)).toFixed(1));
    const singleW = Math.max(96, Math.floor((wMm * 8) / 8) * 8);
    const singleH = Math.max(72, Math.round(hMm * 8));
    const gapPx = Math.round(colGapMm * 8);
    const rowW = Math.max(96, Math.floor(((singleW * cols + gapPx * (cols - 1)) + 7) / 8) * 8);
    const rowH = singleH;

    const base = document.createElement('canvas');
    base.width = rowW; base.height = rowH;
    const ctx = base.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, rowW, rowH);

    const list = Array.isArray(rowItems) ? rowItems : [rowItems];
    for (let c = 0; c < cols; c++) {
      const x = c * (singleW + gapPx);
      const item = list[c];
      if (item) {
        const sticker = renderTagCanvas(item, cfg, true);
        ctx.drawImage(sticker, x, 0, singleW, singleH);
      }
      if (showPreviewGuides && cols > 1) {
        ctx.save();
        ctx.strokeStyle = '#94a3b8';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, 0.5, singleW - 1, singleH - 1);
        ctx.restore();
      }
    }

    const ox = Math.round((cfg.offsetXMm || 0) * 8);
    const oy = Math.round((cfg.offsetYMm || 0) * 8);
    const rot = Number(cfg.rotation) || 0;
    if (ox === 0 && oy === 0 && rot === 0) {
      return { canvas: base, totalWMm, totalHMm: hMm, columns: cols, colGapMm };
    }
    const out = document.createElement('canvas');
    const swap = rot === 90 || rot === 270;
    out.width = swap ? rowH : rowW;
    out.height = swap ? rowW : rowH;
    const octx = out.getContext('2d');
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, out.width, out.height);
    octx.save();
    octx.translate(out.width / 2 + ox, out.height / 2 + oy);
    octx.rotate((rot * Math.PI) / 180);
    octx.drawImage(base, -rowW / 2, -rowH / 2);
    octx.restore();
    return { canvas: out, totalWMm: swap ? hMm : totalWMm, totalHMm: swap ? totalWMm : hMm, columns: cols, colGapMm };
  }

  function groupItemsIntoLabelRows(items, cfg) {
    const cols = Math.max(1, Math.min(3, Number(cfg?.columns) || 1));
    const list = Array.isArray(items) ? items.slice() : [];
    if (!list.length) return [];
    if (cols > 1 && list.length === 1 && cfg?.singleTagFillRow) {
      return [Array.from({ length: cols }, () => list[0])];
    }
    const rows = [];
    for (let i = 0; i < list.length; i += cols) {
      rows.push(list.slice(i, i + cols));
    }
    return rows;
  }

  async function printTagsOverBluetooth(items, tagOpts = {}) {
    if (!Array.isArray(items) || !items.length) return { ok: false, error: 'No tags to print.' };
    const tgt = resolveActiveBtTarget(tagOpts.printerName || '', tagOpts.port || '');
    const hasDirectTarget = (hasNativeAndroidBt() && /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(tgt.port || '')))
      || /^COM\d{1,3}$/i.test(String(tgt.port || ''))
      || !!(_btChar && _btDevice?.gatt?.connected);
    if (!hasDirectTarget) {
      const ok = await connectBluetoothPrinter();
      if (!ok) return { ok: false, error: 'Bluetooth printer not paired or disconnected. Connect your printer in Label Setup or Settings -> Printer -> Bluetooth.' };
    }
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), tagOpts || {}), getDevicePrinterPref());
    const rows = groupItemsIntoLabelRows(items, cfg);
    const proto = resolveBtProtocol(tgt.name, cfg.protocol, true);
    const modeLbl = cfg.columns > 1 ? (cfg.columns + '-Up Side-by-Side') : 'Single';
    try {
      notify('Printing ' + items.length + ' tag(s) in ' + rows.length + ' row(s) (' + cfg.widthMm + '×' + cfg.heightMm + 'mm · ' + modeLbl + ' · ' + proto.toUpperCase() + ') on ' + (tgt.name || 'Bluetooth Printer') + '…');
      for (let i = 0; i < rows.length; i++) {
        const rendered = renderTagRowCanvas(rows[i], cfg, false);
        const bytes = buildTagProtocolBytes(proto, rendered.canvas, rendered.totalWMm, rendered.totalHMm, cfg, i === rows.length - 1);
        const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
        if (!res?.ok) return { ok: false, error: res?.error || 'Bluetooth tag print failed.' };
        if (i + 1 < rows.length) await new Promise(r => setTimeout(r, 260));
      }
      try {
        if (typeof window.glRecordActivity === 'function') {
          window.glRecordActivity('Tag Printed (Bluetooth)', items.length + ' tag(s) · ' + rows.length + ' row(s) · ' + cfg.widthMm + '×' + cfg.heightMm + 'mm (' + modeLbl + ') · ' + proto.toUpperCase() + ' on ' + (tgt.name || 'BT Printer'));
        }
      } catch (_) {}
      notify('Printed ' + items.length + ' tag(s) (' + rows.length + ' row · ' + modeLbl + ' · ' + proto.toUpperCase() + ') on ' + (tgt.name || 'Bluetooth Printer') + '!');
      return { ok: true, count: items.length, rows: rows.length, protocol: proto };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }
  async function testBluetoothPrinter(widthMm = 50, shopName = 'Goldleaf ERP', explicitName = '', explicitPort = '', cfgOverride = null) {
    const cfg = sanitizeTagLabelConfig(Object.assign({}, getTagLabelConfig(), cfgOverride || {}), getDevicePrinterPref());
    const tgt = resolveActiveBtTarget(explicitName, explicitPort);
    const hasDirectTarget = (hasNativeAndroidBt() && /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(String(tgt.port || '')))
      || /^COM\d{1,3}$/i.test(String(tgt.port || ''))
      || !!(_btChar && _btDevice?.gatt?.connected);
    if (!hasDirectTarget) {
      const ok = await connectBluetoothPrinter();
      if (!ok) return { ok: false, error: 'Bluetooth printer not paired or disconnected.' };
    }
    try {
      const proto = resolveBtProtocol(tgt.name, cfg.protocol, true);
      const makeSample = (n) => ({
        tagCode: 'GL-TEST-0' + n,
        product: n === 2 ? 'Gold Chain 916' : 'Gold Ring 916',
        printName: n === 2 ? 'Gold Chain 916' : 'Gold Ring 916',
        metalType: 'Gold',
        purity: 91.6,
        grossWeight: n === 2 ? 8.50 : 4.25,
        netWeight: n === 2 ? 8.40 : 4.10,
        lessWeight: 0.15,
        wastage: 12,
        wastageMode: 'percent',
        makingRate: 450,
        pieces: 1,
        size: n === 2 ? '18' : '16',
        huid: n === 2 ? 'CD34EF' : 'AB12CD',
        rate: 7850,
        totalAmount: n === 2 ? 72500 : 36500,
        tagDate: new Date().toISOString().slice(0, 10),
        counter: 'C1',
        model: 'TEST-' + proto.toUpperCase()
      });
      const rowSamples = Array.from({ length: cfg.columns || 1 }, (_, idx) => makeSample(idx + 1));
      const rendered = renderTagRowCanvas(rowSamples, Object.assign({}, cfg, { shopShortName: cfg.shopShortName || shopName || 'GOLDLEAF' }), false);
      const bytes = buildTagProtocolBytes(proto, rendered.canvas, rendered.totalWMm, rendered.totalHMm, cfg, true);
      const res = await sendBytesToBluetoothTarget(bytes, tgt.name, tgt.port);
      const rowDesc = cfg.columns > 1 ? ('1 Row (' + cfg.columns + ' Side-by-Side · ' + rendered.totalWMm + '×' + rendered.totalHMm + 'mm)') : ('1 Test Tag (' + cfg.widthMm + '×' + cfg.heightMm + 'mm)');
      return res?.ok
        ? { ok: true, protocol: proto, message: rowDesc + ' printed (' + proto.toUpperCase() + ') on ' + (tgt.name || 'Bluetooth') + '!' }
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
    renderTagCanvas,
    renderTagRowCanvas,
    groupItemsIntoLabelRows,
    getTagLabelConfig,
    saveTagLabelConfig,
    TAG_LABEL_PRESETS,
    TAG_FIELD_DEFS,
    TAG_FONT_FAMILIES,
    bluetoothStatus: () => ({ connected: !!(_btChar && _btDevice?.gatt?.connected), name: _btDevice?.name || '', nativeAndroid: hasNativeAndroidBt() }),
    getDevicePrinterPref,
    setDevicePrinterPref,
    getDeviceStationPref,
    setDeviceStationPref,
    helperUrl: HELPER
  };
})();
