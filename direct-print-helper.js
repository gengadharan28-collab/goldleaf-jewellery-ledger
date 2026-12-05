// Goldleaf Universal Thermal Print Router & Multi-Device Cloud Print Station (v2.33.0)
// Supports: Direct Citizen CT-D150 / Universal USB, Wi-Fi/Network & Bluetooth Printers,
// Zero-Stealing Multi-Laptop Cloud Relay, Atomic Single-Print Claim, and Web Bluetooth ESC/POS.
(function () {
  'use strict';
  const HELPER = 'http://127.0.0.1:17655';
  const THERMAL = new Set(['thermal-80', 'thermal-estimate-80', 'thermal-estimate-grid-80', 'thermal-58', 'thermal-estimate-58']);
  const DEVICE_STATION_KEY = 'gl_this_device_print_station';
  let lastPrintAt = 0;

  // Optional direct Web Bluetooth ESC/POS printer connection (Mobile Chrome / Desktop Chrome)
  let _btDevice = null;
  let _btChar = null;

  function notify(message, opts) {
    if (typeof window.say === 'function') window.say(message, opts);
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

  async function helperReady() {
    if (isMobileDevice()) return false;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2200);
    try {
      const res = await fetch(HELPER + '/health', { cache: 'no-store', signal: ctl.signal });
      return res.ok;
    } catch (_) { return false; } finally { clearTimeout(timer); }
  }

  async function helperPrinterStatus(printerName, fresh = false) {
    if (isMobileDevice()) {
      return { helperUp: false, online: false, offline: true, connectionType: 'Mobile', port: '', jobCount: 0, warning: '', legacyHelper: false };
    }
    const target = String(printerName || 'CITIZEN CT-D150').trim() || 'CITIZEN CT-D150';
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    try {
      const url = HELPER + '/status?printer=' + encodeURIComponent(target) + (fresh ? '&fresh=1' : '');
      const res = await fetch(url, { cache: 'no-store', signal: ctl.signal });
      if (res.ok) {
        const d = await res.json().catch(() => null);
        if (d && d.ok !== false) {
          return {
            helperUp: true,
            found: d.found !== false,
            online: !!d.online,
            offline: !d.online,
            connectionType: d.connectionType || 'Local',
            port: d.port || '',
            jobCount: Number(d.jobCount || 0),
            warning: d.warning || '',
            version: d.version || '2.33.0',
            legacyHelper: false
          };
        }
      }
      if (res.status === 404) {
        // Older Citizen Print Helper running (no /status endpoint yet) — allow it cleanly
        const up = await helperReady();
        return { helperUp: up, found: up, online: up, offline: !up, connectionType: 'Local (Legacy Helper)', port: '', jobCount: 0, warning: '', legacyHelper: true };
      }
      return { helperUp: false, online: false, offline: true, connectionType: 'None', port: '', jobCount: 0, warning: '', legacyHelper: false };
    } catch (_) {
      return { helperUp: false, online: false, offline: true, connectionType: 'None', port: '', jobCount: 0, warning: '', legacyHelper: false };
    } finally {
      clearTimeout(timer);
    }
  }

  async function listLocalPrinters() {
    if (isMobileDevice()) return null;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    try {
      const res = await fetch(HELPER + '/printers', { cache: 'no-store', signal: ctl.signal });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return data && data.ok !== false ? data : null;
    } catch (_) { return null; } finally { clearTimeout(timer); }
  }

  function resolveThermalSettings(cfg, mode, template) {
    const isRenuga = isSriRenugaShop(cfg);
    const widthMm = (template === 'thermal-58' || template === 'thermal-estimate-58' || cfg?.thermalSize === '2inch') ? 58 : 80;
    const defaultPrinter = isRenuga ? 'CITIZEN CT-D150' : '';
    const printerName = String(cfg?.thermalPrinterName || defaultPrinter || '').trim() || (isRenuga ? 'CITIZEN CT-D150' : '');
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
    for (let i = 0; i < pixels.length; i += 4) {
      const luminance = (299 * pixels[i] + 587 * pixels[i + 1] + 114 * pixels[i + 2]) / 1000;
      const val = luminance < 170 ? 0 : 255;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = val;
      pixels[i + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  }

  async function renderReceiptCanvas(model, mode, template, widthMm = 80) {
    if (!(await ensureRasterizer())) throw new Error('Receipt renderer unavailable');
    const cfg = pdfConfig(mode);
    const boxW = widthMm === 58 ? 50 : 72;
    const sharpEstimate = mode === 'retail' && (model.kind === 'estimate' || template.startsWith('thermal-estimate-'));
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + boxW + 'mm;height:10px;border:0;visibility:hidden;pointer-events:none;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"><style>'
      + 'html{margin:0!important;padding:0!important;width:' + boxW + 'mm!important;background:#fff!important;}body{margin:0!important;padding:0!important;width:' + boxW + 'mm!important;box-sizing:border-box!important;background:#fff!important;color:#000!important;overflow:hidden!important;}'
      + PDF_DOCUMENT_CSS
      + '.gl-pdf-thermal,.pdf-thermal-ticket,.pdf-thermal-estimate-grid-80{display:block!important;position:relative!important;margin:0!important;width:' + boxW + 'mm!important;max-width:' + boxW + 'mm!important;height:auto!important;padding:0!important;border:' + (sharpEstimate ? '0' : '2px solid #000') + '!important;box-sizing:border-box!important;box-shadow:none!important;background:#fff!important;color:#000!important;overflow:hidden!important;}'
      + '.gl-pdf,.gl-pdf *{color:#000!important;-webkit-text-fill-color:#000!important;-webkit-text-stroke:0!important;font-weight:400!important;text-rendering:geometricPrecision!important}'
      + '.grid80-top,.grid80-product-total,.grid80-summary-row.grid80-highlight,.est-plain-head,.est-plain-highlight,.thermal-items-head,.thermal-total-highlight{border-top-width:1.5px!important;border-bottom-width:1.5px!important;border-color:#000!important}'
      + '.grid80-meta,.grid80-plain-item,.grid80-sec-label,.est-plain-item,.est-plain-section{border-color:#000!important;border-width:1px!important}'
      + (sharpEstimate ? '.gl-pdf,.gl-pdf *,.gl-pdf b,.gl-pdf strong,.gl-pdf th,.gl-pdf td,.gl-pdf h1,.gl-pdf h2,.gl-pdf h3,.gl-pdf small,.gl-pdf span{font-family:monospace!important;font-variant-numeric:tabular-nums!important;color:#000!important;-webkit-text-fill-color:#000!important;font-weight:400!important;-webkit-text-stroke:0!important;text-shadow:none!important;text-rendering:geometricPrecision!important;background-color:transparent!important}.gl-pdf{background-color:#fff!important}' : '')
      + '</style></head><body>' + pdfDocument(model, cfg, template) + '</body></html>');
    doc.close();
    try {
      await doc.fonts?.ready;
      await Promise.all(Array.from(doc.images || []).map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = img.onerror = r; })));
      const receipt = doc.querySelector('.pdf-thermal-estimate-grid-80,.pdf-thermal-ticket,.gl-pdf-thermal,.gl-pdf') || doc.body;
      const receiptHeight = Math.max(receipt.getBoundingClientRect().height, receipt.scrollHeight);
      frame.style.height = Math.ceil(receiptHeight + 2) + 'px';
      const canvas = await window.html2canvas(doc.body, { scale: 3, useCORS: true, backgroundColor: '#ffffff', scrollX: 0, scrollY: 0, logging: false, width: Math.ceil(boxW * 96 / 25.4), height: Math.ceil(receiptHeight + 2) });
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

  // ======================== WEB BLUETOOTH DIRECT ESC/POS PRINTING ========================
  async function connectBluetoothPrinter() {
    if (!navigator.bluetooth) {
      notify('Direct Bluetooth printing requires Chrome on Android or Windows (Web Bluetooth). For other browsers, enable Cloud Print Station or Browser Print.', { forceModal: true, tone: 'danger' });
      return false;
    }
    const SERVICE_UUIDS = [
      '000018f0-0000-1000-8000-00805f9b34fb',
      '0000ff00-0000-1000-8000-00805f9b34fb',
      '49535343-fe7d-4ae5-8fa9-9fafd205e455',
      'e7810a71-73ae-499d-8c15-faa9aef0c3f2'
    ];
    try {
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: SERVICE_UUIDS
      });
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
      if (!writable) throw new Error('Paired device does not expose a thermal ESC/POS print characteristic.');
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

  async function printOverBluetooth(canvas, widthMm = 80) {
    if (!_btChar || !_btDevice?.gatt?.connected) return false;
    const dotW = widthMm === 58 ? 384 : 576;
    const dotH = Math.max(1, Math.round(canvas.height * (dotW / canvas.width)));
    const tmp = document.createElement('canvas');
    tmp.width = dotW; tmp.height = dotH;
    const ctx = tmp.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dotW, dotH);
    ctx.drawImage(canvas, 0, 0, dotW, dotH);
    const img = ctx.getImageData(0, 0, dotW, dotH).data;
    const rowBytes = dotW / 8;
    const header = [0x1B, 0x40, 0x1D, 0x76, 0x30, 0x00, rowBytes & 0xFF, (rowBytes >> 8) & 0xFF, dotH & 0xFF, (dotH >> 8) & 0xFF];
    const raster = new Uint8Array(header.length + rowBytes * dotH + 4);
    raster.set(header, 0);
    let ptr = header.length;
    for (let y = 0; y < dotH; y++) {
      for (let bx = 0; bx < rowBytes; bx++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const idx = (y * dotW + bx * 8 + bit) * 4;
          const luma = (299 * img[idx] + 587 * img[idx + 1] + 114 * img[idx + 2]) / 1000;
          if (luma < 185) byte |= (0x80 >> bit);
        }
        raster[ptr++] = byte;
      }
    }
    raster.set([0x0A, 0x1D, 0x56, 0x42, 0x00], ptr - 1);
    const CHUNK = 128;
    for (let off = 0; off < raster.length; off += CHUNK) {
      const slice = raster.slice(off, off + CHUNK);
      if (_btChar.properties.writeWithoutResponse) await _btChar.writeValueWithoutResponse(slice);
      else await _btChar.writeValue(slice);
    }
    return true;
  }

  // ======================== LOCAL HELPER & CLOUD PRINT RELAY ========================
  async function sendToLocalHelper(printer, imageDataUrl, widthMm, driverProfile, forceReprint = false, requireOnline = true) {
    const res = await fetch(HELPER + '/print', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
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
  }

  async function queueRemotePrint(imageDataUrl, printerName, widthMm) {
    const shopId = (typeof goldleafContext !== 'undefined' ? goldleafContext?.shop_id : window.goldleafContext?.shop_id) || (typeof session !== 'undefined' ? session?.user?.id : null);
    if (typeof client === 'undefined' || !client || typeof session === 'undefined' || !session || !shopId) {
      throw new Error('Sign in to send print jobs to your Shop Print Station.');
    }
    const { data, error } = await client.from('goldleaf_print_jobs').insert({
      shop_id: shopId,
      printer: printerName || 'CITIZEN CT-D150',
      image_data_url: imageDataUrl,
      width_mm: widthMm || 80,
      status: 'pending'
    }).select('id').single();
    if (error) throw new Error(error.message || 'Could not queue remote print job.');
    return data?.id || null;
  }

  async function waitForRemotePrintAck(jobId, printerLabel) {
    if (!jobId || typeof client === 'undefined' || !client) return 'queued';
    const deadline = Date.now() + 9000;
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 1400));
      try {
        const { data } = await client.from('goldleaf_print_jobs').select('status,error_message').eq('id', jobId).single();
        if (!data) break;
        if (data.status === 'printed') {
          notify('Printed on Shop Print Station (' + (printerLabel || 'CITIZEN CT-D150') + ')!');
          return 'printed';
        }
        if (data.status === 'error') {
          notify('Print Station error: ' + (data.error_message || 'Printer failed'), { forceModal: true, tone: 'danger', title: 'Print Station Error' });
          return 'error';
        }
      } catch (_) { break; }
    }
    return 'pending';
  }

  async function directPrint(model, mode, template, printOpts = {}) {
    if (!THERMAL.has(template)) return false;
    const cfg = typeof pdfConfig === 'function' ? pdfConfig(mode) : {};
    const opts = resolveThermalSettings(cfg, mode, template);
    if (opts.printMode === 'browser') return false;
    const forceReprint = !!printOpts?.forceReprint;
    const now = Date.now();
    if (!forceReprint && now - lastPrintAt < 2500) return true;
    lastPrintAt = now;

    try {
      // 1. Check if THIS PC has the Citizen / USB / Wi-Fi / Bluetooth printer connected & ONLINE
      const st = await helperPrinterStatus(opts.printerName, false);
      if (st.helperUp && st.online) {
        const pLabel = opts.printerName || 'Default Thermal Printer';
        notify('Sending receipt to ' + pLabel + ' (' + (st.connectionType || 'Local') + ')…');
        const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
        const res = await sendToLocalHelper(opts.printerName, imageDataUrl, opts.widthMm, opts.driverProfile, forceReprint, !st.legacyHelper);
        if (res && res.offline) {
          // Printer went offline just now -> fall through cleanly to Cloud Print Relay!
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

      // 2. If a Bluetooth thermal printer is paired directly to this Phone/Laptop, print immediately over BLE
      if (_btChar && _btDevice?.gatt?.connected) {
        notify('Printing directly on Bluetooth printer (' + (_btDevice.name || 'Thermal') + ')…');
        const canvas = await renderReceiptCanvas(model, mode, template, opts.widthMm);
        if (await printOverBluetooth(canvas, opts.widthMm)) {
          notify('Printed on Bluetooth Printer!');
          return true;
        }
      }

      // 3. Multi-Laptop & Mobile Cloud Print Relay -> sends to whichever laptop has CITIZEN CT-D150 / Wi-Fi / BT ONLINE
      const cloudRelayEnabled = cfg.remotePrintFromMobile !== false;
      const signedIn = typeof client !== 'undefined' && !!client && typeof session !== 'undefined' && !!session;
      if (cloudRelayEnabled && signedIn) {
        notify('Sending receipt to connected Shop Print Station (' + (opts.printerName || 'CITIZEN CT-D150') + ')…');
        const imageDataUrl = await renderReceipt(model, mode, template, opts.widthMm);
        const jobId = await queueRemotePrint(imageDataUrl, opts.printerName, opts.widthMm);
        // Wait briefly for live confirmation without blocking too long
        const outcome = await waitForRemotePrintAck(jobId, opts.printerName);
        if (outcome === 'pending') {
          const isLaptop = !isMobileDevice();
          const hint = 'Print sent to Cloud Queue, waiting for the Printer Laptop (' + (opts.printerName || 'CITIZEN CT-D150') + ').\n\n'
            + 'On the laptop where the printer is connected (USB / Wi-Fi / Bluetooth):\n'
            + '1. Open Goldleaf and sign in to this shop.\n'
            + '2. Ensure Goldleaf Citizen Print Helper is installed & running (Settings → Print & PDF → Download Citizen Print Helper).'
            + (isLaptop ? '\n\n(If you want to print on THIS laptop via Browser/Wi-Fi/Bluetooth instead, switch 80mm Mode to Browser or Auto.)' : '');
          notify(hint, { forceModal: true, tone: 'danger', title: 'Waiting for Printer Laptop' });
        }
        return true;
      }

      if (opts.printMode === 'auto') {
        lastPrintAt = 0;
        return false;
      }
      throw new Error('Local print bridge is not running on this PC and Cloud Print Relay is disabled. Install the Citizen Print Helper from Settings → Print & PDF or enable Cloud Print Relay.');
    } catch (err) {
      lastPrintAt = 0;
      throw err;
    }
  }

  // ======================== ZERO-STEALING PRINT STATION POLLER ========================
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
      const shopPrinter = cfgR.thermalPrinterName || cfgW.thermalPrinterName || 'CITIZEN CT-D150';
      const st = await helperPrinterStatus(shopPrinter, !!manual);
      // CRITICAL ZERO-STEALING RULE: NEVER claim jobs if helper is NOT running OR target printer is OFFLINE on this PC!
      if (!st.helperUp) {
        if (manual) notify('Goldleaf Citizen Print Helper is NOT running on this PC (127.0.0.1:17655). Install it on the laptop connected to ' + shopPrinter + '.', { forceModal: true, tone: 'danger' });
        return;
      }
      if (!st.online) {
        if (manual) notify('Printer "' + shopPrinter + '" is OFFLINE on this PC (' + (st.connectionType || 'USB') + '). This PC will NOT claim mobile/remote print jobs until the printer is ONLINE here.', { forceModal: true, tone: 'danger', title: 'Printer Offline on This PC' });
        return;
      }

      const { data, error } = await client.from('goldleaf_print_jobs')
        .select('id,printer,image_data_url,width_mm')
        .eq('shop_id', shopId)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(5);
      if (error) {
        if (manual) notify('Print queue error: ' + error.message, { forceModal: true, tone: 'danger' });
        return;
      }
      if (!Array.isArray(data) || !data.length) {
        if (manual) notify('Print Station ONLINE (' + shopPrinter + ' · ' + st.connectionType + ') — no pending mobile/remote jobs.');
        return;
      }

      const driverProf = cfgR.thermalDriverProfile || cfgW.thermalDriverProfile || 'auto';
      for (const job of data) {
        // Atomic claim using guaranteed-valid 'printed' status (100% immune to CHECK constraints & multi-tab double-printing)
        const { data: claimed, error: claimErr } = await client.from('goldleaf_print_jobs')
          .update({ status: 'printed', printed_at: new Date().toISOString() })
          .eq('id', job.id)
          .eq('status', 'pending')
          .select('id');
        if (claimErr || !Array.isArray(claimed) || !claimed.length) continue;

        const pName = job.printer || shopPrinter;
        try {
          const res = await sendToLocalHelper(pName, job.image_data_url, job.width_mm || 80, driverProf, false, !st.legacyHelper);
          if (res && res.offline) {
            // Printer went offline mid-flight -> put back to pending so another online PC can print it!
            await client.from('goldleaf_print_jobs').update({ status: 'pending', printed_at: null }).eq('id', job.id);
            notify('Printer went OFFLINE — job returned to cloud queue.', { forceModal: true, tone: 'danger' });
            break;
          }
          if (!res?.duplicateSkipped) notify('Printed remote job on ' + pName);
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

  window.goldleafDirectPrint = {
    health: helperReady,
    status: helperPrinterStatus,
    listPrinters: listLocalPrinters,
    print: directPrint,
    pollRemote: pollRemotePrintJobs,
    connectBluetooth: connectBluetoothPrinter,
    bluetoothStatus: () => ({ connected: !!(_btChar && _btDevice?.gatt?.connected), name: _btDevice?.name || '' }),
    getDeviceStationPref,
    setDeviceStationPref,
    helperUrl: HELPER
  };
})();
