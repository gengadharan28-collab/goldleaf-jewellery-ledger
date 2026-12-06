/**
 * Goldleaf Jewellery ERP - Instant-Catch Full-Screen QR & Barcode Scanner (v3.0)
 * Zero clutter (no manual input / no Use Tag / no raw camera2 dropdown).
 * Smart Primary Rear Zoom Lens auto-selector (avoids secondary/camera2-4 lenses on Oppo/Samsung/Vivo)
 * + 60fps Hardware BarcodeDetector (ML Kit) + Non-Blocking Macro ROI + Settings Lens Config.
 */

(function(){
  'use strict';

  window.__glTurboQrScanner = true;

  const CAM_PREF_KEY = 'gl_scanner_cam_pref_v1';
  const BEST_CAM_CACHE_KEY = 'gl_scanner_best_cam_cache_v1';

  // Universal Scanner SVG Icon
  window.glScanIconSvg = '<svg class="gl-scan-icon" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">'
    + '<path d="M2 4a2 2 0 0 1 2-2h4v2H4v4H2V4zm14-2h4a2 2 0 0 1 2 2v4h-2V4h-4V2zM2 16h2v4h4v2H4a2 2 0 0 1-2-2v-4zm18 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4zM5 8h4v4H5V8zm2 2h0v0H7v0zm8-2h4v4h-4V8zm2 2h0v0h0V10zm-8 6h4v4H7v-4zm2 2h0v0H9v0zm6-4h4v1h-4v-1zm0 3h2v1h-2v-1zm3-1h1v2h-1v-2z"/>'
    + '</svg>';

  function getScannerPref(){
    try {
      const raw = JSON.parse(localStorage.getItem(CAM_PREF_KEY) || '{}') || {};
      return {
        deviceId: String(raw.deviceId || ''),
        zoom: clamp(Number(raw.zoom) || 1.5, 1.0, 4.5)
      };
    } catch (_) {
      return { deviceId: '', zoom: 1.5 };
    }
  }
  function setScannerPref(patch){
    const cur = getScannerPref();
    const next = {
      deviceId: patch && patch.deviceId !== undefined ? String(patch.deviceId || '') : cur.deviceId,
      zoom: patch && patch.zoom !== undefined ? clamp(Number(patch.zoom) || 1.5, 1.0, 4.5) : cur.zoom
    };
    try { localStorage.setItem(CAM_PREF_KEY, JSON.stringify(next)); } catch (_) {}
    if (!next.deviceId) {
      try { localStorage.removeItem(BEST_CAM_CACHE_KEY); } catch (_) {}
    }
    return next;
  }
  function getCachedBestCam(){
    try {
      const raw = JSON.parse(localStorage.getItem(BEST_CAM_CACHE_KEY) || 'null');
      return raw && raw.deviceId ? raw : null;
    } catch (_) { return null; }
  }
  function setCachedBestCam(deviceId, label, maxZoom){
    try {
      localStorage.setItem(BEST_CAM_CACHE_KEY, JSON.stringify({
        deviceId: String(deviceId || ''),
        label: String(label || ''),
        maxZoom: Number(maxZoom) || 1,
        at: Date.now()
      }));
    } catch (_) {}
  }

  /**
   * Score multi-lens Android/iOS cameras so the PRIMARY Main Autofocus/Zoom Rear Lens ALWAYS wins.
   * On Oppo Reno / OnePlus / Realme / Vivo / Samsung / Xiaomi:
   * - "camera2 0, facing back" = Primary high-res main lens (best autofocus & zoom) -> highest score!
   * - "camera2 2/3/4, facing back" = Ultra-wide / Macro 2MP / Depth / Monochrome -> heavily penalized!
   */
  function scoreRearCamera(dev, idx){
    const lbl = String(dev?.label || '').toLowerCase();
    if (/front|user|selfie|facetime|facing\s*front/.test(lbl)) return -1000;
    let score = 0;
    if (/back|rear|environment/.test(lbl)) score += 60;
    // Camera2 API index check (Android Chrome / WebView)
    const m = lbl.match(/camera2?\s*(\d+)/);
    if (m) {
      const camIdx = parseInt(m[1], 10);
      if (camIdx === 0) score += 140;      // Primary main rear sensor
      else if (camIdx === 1) score -= 20;  // Usually front or secondary
      else score -= (50 + camIdx * 10);    // camera2 2/3/4 = ultrawide / depth / mono / macro
    }
    if (/\bmain\b|\bprimary\b|\bstandard\b|\bback\s*0\b|\brear\s*0\b/.test(lbl)) score += 90;
    if (/ultra|0\.5|0\.6|macro|depth|tof|mono|bokeh|infrared|\bir\b|virtual|logical/.test(lbl)) score -= 95;
    if (/tele|zoom/.test(lbl) && !/ultra/.test(lbl)) score -= 15; // Prefer main lens unless pinned
    // Mild tie-breaker: earlier rear camera in list is almost always main sensor
    score -= (idx || 0) * 2;
    return score;
  }

  function friendlyCameraLabel(dev, idx, isBest){
    const raw = String(dev?.label || '');
    const low = raw.toLowerCase();
    if (/front|user|selfie|facing\s*front/.test(low)) return 'Front Camera';
    if (isBest) return 'Main Rear Camera (Recommended · Best Zoom)';
    if (/ultra|0\.5|0\.6/.test(low)) return 'Rear Ultra-Wide Lens';
    if (/tele/.test(low)) return 'Rear Telephoto Zoom Lens';
    if (/macro/.test(low)) return 'Rear Macro Lens';
    if (/depth|tof|mono/.test(low)) return 'Rear Secondary Sensor';
    return 'Rear Camera ' + (idx + 1);
  }

  async function listFriendlyCameras(requestPermIfEmpty){
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
    let devs = (await navigator.mediaDevices.enumerateDevices().catch(() => []))
      .filter(d => d.kind === 'videoinput');
    const hasLabels = devs.some(d => d.label && d.label.trim().length > 0);
    if (requestPermIfEmpty && (!devs.length || !hasLabels) && navigator.mediaDevices.getUserMedia) {
      try {
        const tmp = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        tmp.getTracks().forEach(t => t.stop());
        devs = (await navigator.mediaDevices.enumerateDevices().catch(() => []))
          .filter(d => d.kind === 'videoinput');
      } catch (_) {}
    }
    const rearOnly = devs
      .map((d, i) => ({ deviceId: d.deviceId, rawLabel: d.label || '', score: scoreRearCamera(d, i), idx: i }))
      .filter(x => x.score > -500)
      .sort((a, b) => b.score - a.score);
    return rearOnly.map((x, rank) => ({
      deviceId: x.deviceId,
      label: friendlyCameraLabel({ label: x.rawLabel }, rank, rank === 0),
      rawLabel: x.rawLabel,
      score: x.score
    }));
  }

  window.glQrScannerSettings = {
    getPref: getScannerPref,
    setPref: setScannerPref,
    listFriendlyCameras: listFriendlyCameras,
    resetCache: function(){
      try { localStorage.removeItem(BEST_CAM_CACHE_KEY); } catch (_) {}
    }
  };

  function playScanBeep(){
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1174.66, ctx.currentTime);
        osc.frequency.setValueAtTime(1567.98, ctx.currentTime + 0.045);
        gain.gain.setValueAtTime(0.24, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.13);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.13);
      }
    } catch (_) {}
    if (navigator.vibrate) {
      try { navigator.vibrate([30, 15, 40]); } catch (_) {}
    }
  }

  let activeStream = null;
  let activeVideoTrack = null;
  let activeVideoEl = null;
  let nativeDetector = null;
  let wasmReady = false;
  let wasmLoadPromise = null;
  let currentZoom = 1.5;
  let hwZoomMin = 1.0;
  let hwZoomMax = 1.0;
  let hwZoomSupported = false;
  let rafId = null;
  let wasmLoopTimer = null;
  let distGuideTimer = null;
  let afPulseTimeout = null;
  let scanResolved = false;
  let openToken = 0;

  let roiCanvas = null;
  let roiCtx = null;
  let wideCanvas = null;
  let wideCtx = null;
  let wasmCanvas = null;
  let wasmCtx = null;
  let sharpCanvas = null;
  let sharpCtx = null;

  const WASM_FORMATS = ['QRCode', 'Code128', 'Code39', 'EAN-13', 'EAN-8', 'UPC-A', 'DataMatrix', 'MicroQRCode'];

  /**
   * Load & pre-warm ZXing-C++ WebAssembly (same class of native C++ speed as Google Pay ML Kit — ~8ms/frame!).
   * Works everywhere including Android WebView, iOS Safari, Firefox, and Chrome offline via Service Worker.
   * CRITICAL: fireImmediately: true is required by zxing-wasm v2.2.1 so prepareZXingModule returns a Promise!
   */
  function ensureWasmEngineLoaded(){
    if (wasmReady && window.ZXingWASM) return Promise.resolve(true);
    if (wasmLoadPromise) return wasmLoadPromise;
    wasmLoadPromise = new Promise(resolve => {
      const fail = () => {
        wasmLoadPromise = null;
        resolve(false);
      };
      const initMod = () => {
        if (!window.ZXingWASM || typeof window.ZXingWASM.prepareZXingModule !== 'function') {
          fail();
          return;
        }
        try {
          const p = window.ZXingWASM.prepareZXingModule({
            overrides: {
              locateFile: (path) => path.endsWith('.wasm') ? './vendor/zxing-wasm/zxing_reader.wasm?v=2.2.1' : path
            },
            fireImmediately: true
          });
          Promise.resolve(p).then(() => {
            wasmReady = true;
            resolve(true);
          }).catch(fail);
        } catch (_) {
          fail();
        }
      };
      if (window.ZXingWASM) { initMod(); return; }
      const existing = document.querySelector('script[data-goldleaf-zxing-wasm]');
      if (existing) {
        existing.addEventListener('load', initMod, { once: true });
        existing.addEventListener('error', fail, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = './vendor/zxing-wasm/zxing-reader.iife.js?v=2.2.1';
      script.async = true;
      script.dataset.goldleafZxingWasm = '1';
      script.onload = initMod;
      script.onerror = fail;
      document.head.appendChild(script);
    });
    return wasmLoadPromise;
  }

  function ensureDecoders(){
    if (!roiCanvas) {
      roiCanvas = document.createElement('canvas');
      roiCanvas.width = 480;
      roiCanvas.height = 480;
      roiCtx = roiCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
    }
    if (!wideCanvas) {
      wideCanvas = document.createElement('canvas');
      wideCanvas.width = 640;
      wideCanvas.height = 280;
      wideCtx = wideCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
    }
    if (!wasmCanvas) {
      wasmCanvas = document.createElement('canvas');
      wasmCanvas.width = 640;
      wasmCanvas.height = 480;
      wasmCtx = wasmCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
    }
    if (!sharpCanvas) {
      sharpCanvas = document.createElement('canvas');
      sharpCanvas.width = 160;
      sharpCanvas.height = 160;
      sharpCtx = sharpCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
    }
    // Tier 1: Chrome / Android Native BarcodeDetector (Google's exact Barhopper / ML Kit C++ engine!)
    if (!nativeDetector && 'BarcodeDetector' in window) {
      try {
        nativeDetector = new window.BarcodeDetector({
          formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'data_matrix']
        });
      } catch (_) {
        try { nativeDetector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128'] }); } catch (_2) {}
      }
    }
    // Tier 2: Pre-warm Native C++ WebAssembly ZXing-C++ engine in parallel (5-15ms/frame across WebView, iOS & Desktop!)
    ensureWasmEngineLoaded();
  }

  function clamp(val, min, max){
    return Math.max(min, Math.min(max, val));
  }

  /**
   * Open the Clean, Instant-Catch Full-Screen QR & Barcode Scanner
   */
  window.openQrScanner = function(opts){
    if (typeof opts === 'function') opts = { onScan: opts };
    else opts = opts || {};
    const onScan = opts.onScan || function(code){ console.log('Scanned:', code); };
    const title = opts.title || 'Scan Tag QR / Barcode';

    // Tier 0: Native Android Google Play Services ML Kit Code Scanner (LITERALLY Google Pay's exact engine in APK!)
    if (window.GoldleafScanner && typeof window.GoldleafScanner.scan === 'function') {
      window.__glNativeScanCb = function(code){
        const clean = String(code || '').trim();
        if (!clean) return;
        playScanBeep();
        try { onScan(clean); } catch (err) { console.error('native onScan error:', err); }
      };
      try {
        window.GoldleafScanner.scan('__glNativeScanCb');
        return Promise.resolve(true);
      } catch (_) {}
    }

    closeQrScanner();
    scanResolved = false;
    const myToken = ++openToken;
    const pref = getScannerPref();
    currentZoom = pref.zoom || 1.5;
    ensureDecoders();

    const modal = document.createElement('div');
    modal.id = 'glQrScannerModal';
    modal.className = 'gl-qr-modal-backdrop gl-gpay-screen';
    modal.innerHTML = ''
      + '<div class="gl-gpay-container" role="dialog" aria-modal="true" aria-label="' + String(title).replace(/"/g, '&quot;') + '">'
      + '  <video id="glGpayVideo" class="gl-gpay-video" autoplay playsinline muted disablepictureinpicture disableremoteplayback controlslist="nodownload nofullscreen noremoteplayback" poster="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"></video>'
      + '  <div class="gl-gpay-scrim">'
      + '    <header class="gl-gpay-topbar">'
      + '      <button type="button" class="gl-gpay-topbtn" id="glQrCloseBtn" aria-label="Close scanner">'
      + '        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>'
      + '      </button>'
      + '      <div class="gl-gpay-topactions">'
      + '        <button type="button" class="gl-gpay-topbtn" id="glQrTorchBtn" title="Flashlight" aria-label="Toggle Flashlight" style="display:none">'
      + '          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12v4z"/><line x1="6" y1="6" x2="18" y2="6"/><line x1="12" y1="12" x2="12" y2="12.01"/></svg>'
      + '        </button>'
      + '        <button type="button" class="gl-gpay-topbtn" id="glQrSettingsBtn" title="Scanner Camera Settings" aria-label="Scanner Settings">'
      + '          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
      + '        </button>'
      + '      </div>'
      + '    </header>'
      + '    <div class="gl-gpay-center-stage" id="glQrViewport">'
      + '      <div class="gl-qr-dist-hud" id="glQrDistHud" aria-live="polite">'
      + '        <div class="gl-qr-dist-row"><span id="glQrDistText">📏 Hold phone ~4 in away from QR</span></div>'
      + '        <div class="gl-qr-dist-bar">'
      + '          <span>Close</span>'
      + '          <div class="gl-qr-dist-track"><div class="gl-qr-dist-ok"></div><div class="gl-qr-dist-dot" id="glQrDistDot"></div></div>'
      + '          <span>Far</span>'
      + '        </div>'
      + '      </div>'
      + '      <div class="gl-gpay-status-chip" id="glQrStatusPill">'
      + '        <span class="gl-gpay-status-dot"></span>'
      + '        <span id="glQrStatusText">Point at tag QR or barcode</span>'
      + '      </div>'
      + '      <div class="gl-gpay-cutout" id="glQrReticle">'
      + '        <span class="gl-gpay-corner c-blue"></span>'
      + '        <span class="gl-gpay-corner c-red"></span>'
      + '        <span class="gl-gpay-corner c-yellow"></span>'
      + '        <span class="gl-gpay-corner c-green"></span>'
      + '      </div>'
      + '      <div class="gl-qr-focus-ring" id="glQrFocusRing" style="display:none"></div>'
      + '      <div class="gl-gpay-zoom-bar" role="group" aria-label="Zoom">'
      + '        <button type="button" class="gl-qr-zpill" data-zoom="1">1x</button>'
      + '        <button type="button" class="gl-qr-zpill" data-zoom="1.5">1.5x</button>'
      + '        <button type="button" class="gl-qr-zpill" data-zoom="2">2x</button>'
      + '        <button type="button" class="gl-qr-zpill" data-zoom="3">3x</button>'
      + '      </div>'
      + '      <button type="button" class="gl-gpay-gallery-btn" id="glQrUploadBtn">'
      + '        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" ry="3"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>'
      + '        <span>Upload photo</span>'
      + '      </button>'
      + '      <input type="file" id="glQrFileInput" accept="image/*" style="display:none">'
      + '    </div>'
      + '  </div>'
      + '</div>';

    document.body.appendChild(modal);

    const closeBtn = document.getElementById('glQrCloseBtn');
    if (closeBtn) closeBtn.onclick = closeQrScanner;

    const settingsBtn = document.getElementById('glQrSettingsBtn');
    if (settingsBtn) {
      settingsBtn.onclick = function(){
        closeQrScanner();
        if (typeof window.erpOpenPage === 'function') window.erpOpenPage('Settings');
        else if (typeof window.go === 'function') window.go('Settings');
        setTimeout(function(){
          if (typeof window.rgaOpenSetting === 'function') window.rgaOpenSetting('Barcode Scanner', 'Barcode & QR Scanner (USB / BT)');
        }, 60);
      };
    }

    const handleSuccess = function(decodedText){
      if (scanResolved || !decodedText) return;
      const clean = String(decodedText).trim();
      if (!clean) return;
      scanResolved = true;
      stopEngines();

      const reticle = document.getElementById('glQrReticle');
      if (reticle) {
        reticle.classList.remove('is-optimal');
        reticle.classList.add('is-locked');
      }
      updateDistanceHud('✅ Captured! Reading tag…', 50, 'ok');
      updateStatus('✓ ' + clean, true);
      playScanBeep();

      // Ultra-snappy 45ms confirmation flash -> instant handoff!
      setTimeout(function(){
        closeQrScanner();
        try { onScan(clean); } catch (err) { console.error('onScan error:', err); }
      }, 45);
    };

    bindControls(handleSuccess);
    startBestRearCamera(myToken, handleSuccess);
    return Promise.resolve(true);
  };

  function updateStatus(text, locked){
    const el = document.getElementById('glQrStatusText');
    const pill = document.getElementById('glQrStatusPill');
    if (el) el.textContent = text;
    if (pill) pill.classList.toggle('is-locked', !!locked);
  }

  function updateDistanceHud(text, dotPct, state){
    const hud = document.getElementById('glQrDistHud');
    const txt = document.getElementById('glQrDistText');
    const dot = document.getElementById('glQrDistDot');
    const reticle = document.getElementById('glQrReticle');
    if (txt && text) txt.textContent = text;
    if (dot && typeof dotPct === 'number') dot.style.left = clamp(dotPct, 6, 94) + '%';
    if (hud) {
      hud.classList.toggle('is-ok', state === 'ok');
      hud.classList.toggle('is-warn', state === 'warn');
    }
    if (reticle && !scanResolved) {
      reticle.classList.toggle('is-optimal', state === 'ok');
    }
  }

  function triggerAutofocusPulse(normX, normY){
    if (!activeVideoTrack || typeof activeVideoTrack.applyConstraints !== 'function') return;
    try {
      const caps = activeVideoTrack.getCapabilities ? (activeVideoTrack.getCapabilities() || {}) : {};
      const modes = Array.isArray(caps.focusMode) ? caps.focusMode : [];
      const adv = [];
      if (typeof normX === 'number' && typeof normY === 'number' && caps.pointsOfInterest) {
        adv.push({ pointsOfInterest: [{ x: clamp(normX, 0.05, 0.95), y: clamp(normY, 0.05, 0.95) }] });
      }
      if (modes.includes('single-shot')) {
        adv.push({ focusMode: 'single-shot' });
        activeVideoTrack.applyConstraints({ advanced: adv }).catch(function(){});
        if (afPulseTimeout) clearTimeout(afPulseTimeout);
        afPulseTimeout = setTimeout(function(){
          if (activeVideoTrack && !scanResolved && modes.includes('continuous')) {
            try { activeVideoTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(function(){}); } catch (_) {}
          }
        }, 360);
      } else if (!modes.length || modes.includes('continuous')) {
        adv.push({ focusMode: 'continuous' });
        activeVideoTrack.applyConstraints({ advanced: adv }).catch(function(){});
      }
    } catch (_) {}
  }

  function applyScannerZoom(zoomLevel, persistVisualOnly){
    const z = clamp(Number(zoomLevel) || 1.0, 1.0, 4.5);
    currentZoom = Math.round(z * 10) / 10;

    document.querySelectorAll('.gl-qr-zpill[data-zoom]').forEach(function(btn){
      const bz = parseFloat(btn.getAttribute('data-zoom') || '1');
      btn.classList.toggle('active', Math.abs(bz - currentZoom) < 0.28);
    });

    let appliedHw = 1.0;
    if (hwZoomSupported && activeVideoTrack) {
      appliedHw = clamp(currentZoom, hwZoomMin, hwZoomMax);
      try {
        activeVideoTrack.applyConstraints({ advanced: [{ zoom: appliedHw }] }).catch(function(){
          try { activeVideoTrack.applyConstraints({ zoom: appliedHw }).catch(function(){}); } catch (_) {}
        });
      } catch (_) {}
    }

    const residualScale = clamp(currentZoom / appliedHw, 1.0, 4.5);
    if (activeVideoEl) {
      activeVideoEl.style.transformOrigin = 'center center';
      activeVideoEl.style.transition = persistVisualOnly ? 'transform 0.12s ease-out' : 'transform 0.2s ease-out';
      activeVideoEl.style.transform = residualScale > 1.01 ? ('scale(' + residualScale.toFixed(2) + ')') : 'scale(1)';
    }
  }

  window.glSetScannerZoom = function(z){
    applyScannerZoom(z, true);
  };

  function bindControls(handleSuccess){
    document.querySelectorAll('.gl-qr-zpill').forEach(function(btn){
      btn.onclick = function(e){
        e.stopPropagation();
        applyScannerZoom(parseFloat(btn.getAttribute('data-zoom') || '1.5'), true);
      };
    });

    const uploadBtn = document.getElementById('glQrUploadBtn');
    const fileInput = document.getElementById('glQrFileInput');
    if (uploadBtn && fileInput) {
      uploadBtn.onclick = function(){ fileInput.click(); };
      fileInput.onchange = function(e){
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        scanUploadedFileMacro(file, handleSuccess);
      };
    }

    const torchBtn = document.getElementById('glQrTorchBtn');
    if (torchBtn) {
      let torchOn = false;
      torchBtn.onclick = function(){
        torchOn = !torchOn;
        if (activeVideoTrack) {
          try { activeVideoTrack.applyConstraints({ advanced: [{ torch: torchOn }] }).catch(function(){}); } catch (_) {}
        }
        torchBtn.classList.toggle('is-active', torchOn);
      };
    }

    const stage = document.getElementById('glQrViewport');
    if (stage) {
      let startDist = 0;
      let startZoom = 1.5;

      stage.addEventListener('touchstart', function(e){
        if (e.touches && e.touches.length === 2) {
          startDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          startZoom = currentZoom;
        }
      }, { passive: true });

      stage.addEventListener('touchmove', function(e){
        if (e.touches && e.touches.length === 2 && startDist > 12) {
          const dist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          applyScannerZoom(startZoom * (dist / startDist), true);
        }
      }, { passive: true });

      stage.addEventListener('click', function(e){
        if (e.target.closest('button')) return;
        const rect = stage.getBoundingClientRect();
        const ring = document.getElementById('glQrFocusRing');
        if (ring) {
          ring.style.left = (e.clientX - rect.left) + 'px';
          ring.style.top = (e.clientY - rect.top) + 'px';
          ring.style.display = 'block';
          ring.classList.remove('animate');
          void ring.offsetWidth;
          ring.classList.add('animate');
          clearTimeout(ring._t);
          ring._t = setTimeout(function(){ ring.style.display = 'none'; }, 600);
        }
        const normX = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0.05, 0.95);
        const normY = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0.05, 0.95);
        triggerAutofocusPulse(normX, normY);
      });
    }
  }

  async function openStreamWithConstraints(videoConstraint){
    try {
      return await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
    } catch (_) {
      return null;
    }
  }

  async function attachStreamToVideo(stream, video, myToken){
    if (scanResolved || myToken !== openToken || !document.getElementById('glQrScannerModal')) {
      stream.getTracks().forEach(t => t.stop());
      return null;
    }
    if (activeStream && activeStream !== stream) {
      try { activeStream.getTracks().forEach(t => t.stop()); } catch (_) {}
    }
    activeStream = stream;
    video.srcObject = stream;
    try { await video.play(); } catch (_) {}

    const track = stream.getVideoTracks()[0] || null;
    activeVideoTrack = track;
    hwZoomSupported = false;
    hwZoomMin = 1.0;
    hwZoomMax = 1.0;

    let caps = null;
    if (track) {
      try {
        caps = track.getCapabilities ? track.getCapabilities() : null;
        if (caps) {
          if (typeof caps.zoom === 'object' && caps.zoom !== null) {
            hwZoomSupported = (Number(caps.zoom.max) || 1) > 1.05;
            hwZoomMin = Number(caps.zoom.min) || 1.0;
            hwZoomMax = Number(caps.zoom.max) || 5.0;
          } else if (typeof caps.zoom === 'number' && caps.zoom > 1.05) {
            hwZoomSupported = true;
            hwZoomMax = caps.zoom;
          }
          const torchBtn = document.getElementById('glQrTorchBtn');
          if (torchBtn) torchBtn.style.display = caps.torch ? '' : 'none';
        }
      } catch (_) {}
      try {
        const adv = [];
        if (!caps || !caps.focusMode || caps.focusMode.includes('continuous')) adv.push({ focusMode: 'continuous' });
        if (!caps || !caps.exposureMode || caps.exposureMode.includes('continuous')) adv.push({ exposureMode: 'continuous' });
        if (!caps || !caps.whiteBalanceMode || caps.whiteBalanceMode.includes('continuous')) adv.push({ whiteBalanceMode: 'continuous' });
        if (adv.length) track.applyConstraints({ advanced: adv }).catch(function(){});
      } catch (_) {}
    }
    return { track, caps };
  }

  /**
   * Smart Auto-Best Main Rear Zoom Camera Launcher
   * Fixes Oppo Reno / multi-lens Android phones opening camera2 4 (depth/macro/ultra-wide) instead of camera2 0 (main autofocus zoom lens).
   */
  async function startBestRearCamera(myToken, onSuccess){
    stopEngines();
    const video = document.getElementById('glGpayVideo');
    if (!video) return;
    activeVideoEl = video;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      updateStatus('Camera unavailable • Tap Upload photo', false);
      return;
    }

    const pref = getScannerPref();
    const cachedBest = getCachedBestCam();
    let targetDeviceId = pref.deviceId || (cachedBest ? cachedBest.deviceId : '');

    // If no pinned/cached lens yet, check if device labels are already unlocked so we pick camera2 0 on the VERY first call!
    if (!targetDeviceId && navigator.mediaDevices.enumerateDevices) {
      try {
        const preDevs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
        const hasLbl = preDevs.some(d => d.label && d.label.trim().length > 0);
        if (hasLbl) {
          const ranked = preDevs
            .map((d, i) => ({ d, s: scoreRearCamera(d, i) }))
            .filter(x => x.s > -500)
            .sort((a, b) => b.s - a.s);
          if (ranked[0] && ranked[0].d.deviceId) {
            targetDeviceId = ranked[0].d.deviceId;
          }
        }
      } catch (_) {}
    }

    const baseRes = {
      width: { min: 1280, ideal: 1920 },
      height: { min: 720, ideal: 1080 },
      frameRate: { ideal: 30, max: 60 }
    };

    let stream = null;
    if (targetDeviceId) {
      stream = await openStreamWithConstraints(Object.assign({ deviceId: { exact: targetDeviceId } }, baseRes))
        || await openStreamWithConstraints({ deviceId: { exact: targetDeviceId } });
    }
    if (!stream) {
      stream = await openStreamWithConstraints(Object.assign({ facingMode: { ideal: 'environment' } }, baseRes))
        || await openStreamWithConstraints({ facingMode: { ideal: 'environment' } })
        || await openStreamWithConstraints(true);
    }

    if (!stream) {
      if (myToken === openToken) updateStatus('Allow camera permission or tap Upload photo', false);
      return;
    }

    let attached = await attachStreamToVideo(stream, video, myToken);
    if (!attached) return;

    // Auto-verify lens quality on first open (when no explicit lens pinned in Settings):
    // If Android OS gave us a secondary lens (like camera2 4, facing back) while a primary zoom lens (camera2 0) exists, swap silently!
    if (!pref.deviceId && navigator.mediaDevices.enumerateDevices) {
      try {
        const allDevs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
        const curDevId = attached.track?.getSettings?.()?.deviceId || '';
        const curLabel = attached.track?.label || (allDevs.find(d => d.deviceId === curDevId)?.label || '');
        const rankedRear = allDevs
          .map((d, i) => ({ d, s: scoreRearCamera(d, i) }))
          .filter(x => x.s > -500)
          .sort((a, b) => b.s - a.s);

        const bestCandidate = rankedRear[0]?.d || null;
        const curScore = scoreRearCamera({ label: curLabel }, 0);
        const bestScore = rankedRear[0]?.s ?? curScore;
        const curHasZoom = hwZoomSupported && hwZoomMax >= 1.5;

        if (bestCandidate && bestCandidate.deviceId && bestCandidate.deviceId !== curDevId && (bestScore >= curScore + 40 || !curHasZoom)) {
          // Silently hot-swap to the true Main Rear Zoom Lens (e.g. camera2 0, facing back)!
          const betterStream = await openStreamWithConstraints(Object.assign({ deviceId: { exact: bestCandidate.deviceId } }, baseRes))
            || await openStreamWithConstraints({ deviceId: { exact: bestCandidate.deviceId } });
          if (betterStream && myToken === openToken && !scanResolved) {
            const swapped = await attachStreamToVideo(betterStream, video, myToken);
            if (swapped) {
              attached = swapped;
              setCachedBestCam(bestCandidate.deviceId, bestCandidate.label || '', hwZoomMax);
            }
          }
        } else if (curDevId) {
          setCachedBestCam(curDevId, curLabel, hwZoomMax);
        }
      } catch (_) {}
    }

    // Apply ONE steady optimal zoom (1.5x default — keeps small jewellery tag QRs inside minimum focal range without blur!)
    const steadyZoom = pref.zoom || (hwZoomSupported ? Math.min(1.5, hwZoomMax) : 1.5);
    applyScannerZoom(steadyZoom, false);
    updateDistanceHud('📏 Hold phone ~4 in away from QR', 50, 'neutral');
    updateStatus('Ready • Center QR or barcode', false);

    startInstantDecodeLoop(video, myToken, onSuccess);
  }

  /**
   * Fast grayscale contrast stretch in-place on ImageData (cuts through shiny gold/silver glare & faint thermal prints!)
   */
  function enhanceContrastImageData(imgData){
    const d = imgData.data;
    let minL = 255, maxL = 0;
    for (let i = 0; i < d.length; i += 16) {
      const l = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      if (l < minL) minL = l;
      if (l > maxL) maxL = l;
    }
    const span = maxL - minL;
    if (span < 18 || (minL < 22 && maxL > 235)) return imgData;
    const scale = 255 / Math.max(18, span);
    for (let i = 0; i < d.length; i += 4) {
      const l = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      let v = Math.round((l - minL) * scale);
      if (v < 0) v = 0;
      else if (v > 255) v = 255;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    return imgData;
  }

  /**
   * Live Real-Time Camera Distance & Focus Guidance Analyzer (~140ms, <1ms CPU)
   * Uses hardware focusDistance (when supported) + optical Laplacian sharpness, edge density, contrast & brightness
   * so as the user moves the phone back/closer, the inch guidance dynamically counts down to "OK / Perfect distance"!
   */
  function startDistanceGuidanceLoop(videoEl, myToken){
    if (distGuideTimer) {
      clearInterval(distGuideTimer);
      distGuideTimer = null;
    }
    let emaSharp = 0;
    let emaEdge = 0;
    let peakSharp = 26;
    let blurryTicks = 0;
    let startedAt = Date.now();
    const gray = new Uint8Array(160 * 160);

    distGuideTimer = setInterval(function(){
      if (scanResolved || myToken !== openToken) return;
      if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !sharpCtx) return;

      try {
        const vw = videoEl.videoWidth;
        const vh = videoEl.videoHeight;
        const side = clamp(Math.floor(Math.min(vw, vh) * 0.48), 80, Math.min(vw, vh));
        const sx = Math.floor((vw - side) * 0.5);
        const sy = Math.floor((vh - side) * 0.5);
        sharpCtx.drawImage(videoEl, sx, sy, side, side, 0, 0, 160, 160);
        const px = sharpCtx.getImageData(0, 0, 160, 160).data;

        let sumL = 0;
        let minL = 255;
        let maxL = 0;
        for (let i = 0, p = 0; i < 25600; i++, p += 4) {
          const l = (px[p] * 77 + px[p + 1] * 150 + px[p + 2] * 29) >> 8;
          gray[i] = l;
          sumL += l;
          if (l < minL) minL = l;
          if (l > maxL) maxL = l;
        }
        const meanLuma = sumL / 25600;
        const contrastSpan = maxL - minL;

        // 4-neighbor Laplacian sharpness & high-contrast edge density on inner 156x156 region (stride 2 -> ~6000 ops = <0.6ms!)
        let lapSum = 0;
        let strongEdges = 0;
        let samples = 0;
        for (let y = 2; y < 158; y += 2) {
          const row = y * 160;
          for (let x = 2; x < 158; x += 2) {
            const idx = row + x;
            const c = gray[idx];
            const lap = Math.abs(4 * c - gray[idx - 1] - gray[idx + 1] - gray[idx - 160] - gray[idx + 160]);
            lapSum += lap;
            if (lap > 36) strongEdges++;
            samples++;
          }
        }
        const rawSharp = lapSum / Math.max(1, samples);
        const rawEdgeFrac = strongEdges / Math.max(1, samples);

        emaSharp = emaSharp === 0 ? rawSharp : (emaSharp * 0.55 + rawSharp * 0.45);
        emaEdge = emaEdge === 0 ? rawEdgeFrac : (emaEdge * 0.55 + rawEdgeFrac * 0.45);
        if (emaSharp > peakSharp) peakSharp = Math.min(68, emaSharp);

        // Give camera 650ms warm-up on initial open so user sees initial distance intimation clearly
        if (Date.now() - startedAt < 650) {
          const initIn = currentZoom >= 2.4 ? '5–6 in' : (currentZoom >= 1.8 ? '4–5 in' : '3.5–4.5 in');
          updateDistanceHud('📏 Hold phone ~' + initIn + ' away from QR', 50, 'neutral');
          return;
        }

        // Low-light detection
        if (meanLuma < 46) {
          updateDistanceHud('💡 Too dark • Tap Flashlight & hold ~4 in away', 50, 'warn');
          return;
        }

        // Check if hardware lens focusDistance (in meters) is exposed by device
        let hwInches = 0;
        try {
          const st = activeVideoTrack?.getSettings?.();
          if (st && typeof st.focusDistance === 'number' && st.focusDistance > 0.02 && st.focusDistance < 2.0) {
            hwInches = st.focusDistance * 39.3701;
          }
        } catch (_) {}

        // Ideal distance scales gently with current zoom (1x -> ~3.5in, 1.5x -> ~4.5in, 2x -> ~5.5in, 3x -> ~7in)
        const idealIn = clamp(2.5 + currentZoom * 1.35, 3.5, 7.5);
        const idealMin = idealIn - 1.0;
        const idealMax = idealIn + 1.5;

        // If blank/uniform surface (no QR/tag inside box yet)
        if (contrastSpan < 34) {
          blurryTicks = 0;
          updateDistanceHud('📏 Hold ~' + Math.round(idealIn) + ' in away • Point at tag QR', 50, 'neutral');
          return;
        }

        // Path A: True hardware focusDistance available (accurate real-time inch countdown!)
        if (hwInches > 0) {
          if (hwInches < idealMin) {
            const rem = clamp(Math.round((idealIn - hwInches) * 2) / 2, 0.5, 4.0);
            const dotPos = clamp(42 - rem * 9, 10, 38);
            updateDistanceHud('📏 Move back ~' + rem.toFixed(rem % 1 ? 1 : 0) + ' in' + (rem <= 0.5 ? ' (Almost OK!)' : ''), dotPos, 'warn');
            blurryTicks++;
          } else if (hwInches > idealMax) {
            const rem = clamp(Math.round((hwInches - idealIn) * 2) / 2, 0.5, 4.5);
            const dotPos = clamp(58 + rem * 8, 62, 90);
            updateDistanceHud('📏 Move closer ~' + rem.toFixed(rem % 1 ? 1 : 0) + ' in' + (rem <= 0.5 ? ' (Almost OK!)' : ''), dotPos, 'warn');
            blurryTicks = 0;
          } else if (emaSharp < 11) {
            blurryTicks++;
            updateDistanceHud('📏 Hold steady • Focusing (~' + Math.round(hwInches) + ' in)…', 46, 'neutral');
          } else {
            blurryTicks = 0;
            updateDistanceHud('✅ Perfect distance (~' + Math.round(hwInches) + ' in) — Hold steady!', 50, 'ok');
          }
        } else {
          // Path B: Universal Optical Sharpness + Edge Density live inch countdown (works on ALL phones & laptops!)
          const targetSharp = Math.max(20, peakSharp * 0.72);
          const ratio = clamp(emaSharp / targetSharp, 0, 1.3);

          if (ratio < 0.78) {
            // Blurry / out of focus -> usually held too close; smoothly count down inches as focus sharpens!
            blurryTicks++;
            const remIn = clamp(Math.round(((0.82 - ratio) / 0.82) * 3.0 * 2) / 2, 0.5, 3.0);
            const dotPos = clamp(40 - remIn * 10, 10, 38);
            const remTxt = remIn % 1 ? remIn.toFixed(1) : String(remIn);
            updateDistanceHud(
              remIn <= 0.5
                ? '📏 Move back ~0.5 in — Almost OK!'
                : ('📏 Move back ~' + remTxt + ' in for sharp QR'),
              dotPos,
              'warn'
            );
          } else if (emaEdge < 0.038) {
            // Sharp image, but QR/tag pattern is small / too far away
            blurryTicks = 0;
            const remIn = emaEdge < 0.015 ? 2.0 : (emaEdge < 0.026 ? 1.0 : 0.5);
            const dotPos = clamp(58 + remIn * 14, 62, 88);
            const remTxt = remIn % 1 ? remIn.toFixed(1) : String(remIn);
            updateDistanceHud(
              remIn <= 0.5
                ? '📏 Move closer ~0.5 in — Almost OK!'
                : ('📏 Move closer ~' + remTxt + ' in'),
              dotPos,
              'warn'
            );
          } else {
            // Sharp edges AND strong QR/barcode detail right in the sweet spot!
            blurryTicks = 0;
            updateDistanceHud('✅ Perfect distance — Hold steady!', 50, 'ok');
          }
        }

        // Gentle automatic autofocus nudge if camera stays blurry for ~2.6s (18 ticks)
        if (blurryTicks >= 18) {
          blurryTicks = 0;
          triggerAutofocusPulse(0.5, 0.5);
        }
      } catch (_) {}
    }, 140);
  }

  /**
   * 60fps Zero-Lag Hardware BarcodeDetector (Google Barhopper) + 4-Pass C++ WebAssembly ZXing-C++ Loop
   * Engineered for tiny 6mm–10mm thermal jewellery tag QRs, wide 1D Code128/Code39 barcodes, AND glossy gold glare!
   */
  function startInstantDecodeLoop(videoEl, myToken, onSuccess){
    stopEngines();
    ensureDecoders();
    startDistanceGuidanceLoop(videoEl, myToken);

    let nativeBusy = false;
    let frameCount = 0;

    const tick = function(){
      if (scanResolved || myToken !== openToken) return;
      rafId = requestAnimationFrame(tick);

      if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || nativeBusy) return;
      if (!nativeDetector) return;

      nativeBusy = true;
      frameCount++;
      const pass = frameCount % 4;

      // Pass 0: Full 1080p <video> zero-copy (normal & off-center QRs/barcodes)
      // Pass 1: 0.58 center-ROI crop (480x480) for standard jewellery tags
      // Pass 2: Wide horizontal strip (0.86W x 0.42H -> 640x280) specifically for 1D Code128 / Code39 barcodes!
      // Pass 3: Ultra-micro center-ROI crop (0.32 -> 480x480) with contrast boost for tiny 6-8mm rat-tail tags!
      let targetSource = videoEl;
      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      if (pass === 2 && wideCtx && wideCanvas) {
        const cw = clamp(Math.floor(vw * 0.86), 160, vw);
        const ch = clamp(Math.floor(vh * 0.42), 90, vh);
        const sx = Math.floor((vw - cw) * 0.5);
        const sy = Math.floor((vh - ch) * 0.5);
        wideCtx.imageSmoothingEnabled = true;
        wideCtx.imageSmoothingQuality = 'high';
        wideCtx.drawImage(videoEl, sx, sy, cw, ch, 0, 0, 640, 280);
        targetSource = wideCanvas;
      } else if ((pass === 1 || pass === 3) && roiCtx && roiCanvas) {
        const frac = pass === 1 ? 0.58 : 0.32;
        const cropSide = clamp(Math.floor(Math.min(vw, vh) * frac), 100, Math.min(vw, vh));
        const sx = Math.floor((vw - cropSide) * 0.5);
        const sy = Math.floor((vh - cropSide) * 0.5);
        roiCtx.imageSmoothingEnabled = true;
        roiCtx.imageSmoothingQuality = 'high';
        roiCtx.filter = pass === 3 ? 'contrast(1.3)' : 'none';
        roiCtx.drawImage(videoEl, sx, sy, cropSide, cropSide, 0, 0, 480, 480);
        roiCtx.filter = 'none';
        targetSource = roiCanvas;
      }

      nativeDetector.detect(targetSource).then(function(hits){
        nativeBusy = false;
        if (scanResolved || myToken !== openToken) return;
        if (hits && hits.length > 0 && hits[0].rawValue) {
          onSuccess(hits[0].rawValue);
        }
      }).catch(function(){
        nativeBusy = false;
      });
    };

    rafId = requestAnimationFrame(tick);

    // Tier 2: High-Speed C++ WebAssembly ZXing-C++ 4-Pass Loop (~8-15ms/frame across Android WebView, iOS & Desktop!)
    // Pass 0: Full-frame 640x480 | Pass 1: Wide 1D barcode strip 640x280 | Pass 2: 0.56 tag crop | Pass 3: 0.30 micro-tag + contrast stretch + denoise
    const wasmInterval = nativeDetector ? 90 : 35;
    let wasmBusy = false;
    let wasmPass = 0;
    wasmLoopTimer = setInterval(function(){
      if (scanResolved || myToken !== openToken || wasmBusy || !wasmReady || !window.ZXingWASM) return;
      if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !wasmCtx || !wasmCanvas) return;

      wasmBusy = true;
      try {
        const vw = videoEl.videoWidth;
        const vh = videoEl.videoHeight;
        const minDim = Math.min(vw, vh);
        const mode = wasmPass++ % 4;
        let outW = 480, outH = 480, sx = 0, sy = 0, cw = vw, ch = vh;
        if (mode === 0) {
          // Full-frame capture (catches QR/barcodes anywhere in frame!)
          outW = 640;
          outH = Math.max(240, Math.min(480, Math.round(640 * (vh / Math.max(1, vw)))));
        } else if (mode === 1) {
          // Wide horizontal 1D barcode strip (Code128 / Code39 / EAN)
          cw = clamp(Math.floor(vw * 0.88), 160, vw);
          ch = clamp(Math.floor(vh * 0.44), 90, vh);
          sx = Math.floor((vw - cw) * 0.5);
          sy = Math.floor((vh - ch) * 0.5);
          outW = 640;
          outH = 280;
        } else {
          // Mode 2: 0.56 standard tag crop | Mode 3: 0.30 ultra-micro 6mm tag crop + contrast boost
          const frac = mode === 2 ? 0.56 : 0.30;
          const cropSide = clamp(Math.floor(minDim * frac), 96, minDim);
          cw = cropSide;
          ch = cropSide;
          sx = Math.floor((vw - cropSide) * 0.5);
          sy = Math.floor((vh - cropSide) * 0.5);
          outW = 480;
          outH = 480;
        }
        if (wasmCanvas.width !== outW || wasmCanvas.height !== outH) {
          wasmCanvas.width = outW;
          wasmCanvas.height = outH;
        }
        wasmCtx.imageSmoothingEnabled = true;
        wasmCtx.imageSmoothingQuality = 'high';
        wasmCtx.drawImage(videoEl, sx, sy, cw, ch, 0, 0, outW, outH);
        let imgData = wasmCtx.getImageData(0, 0, outW, outH);
        if (mode === 3) imgData = enhanceContrastImageData(imgData);
        window.ZXingWASM.readBarcodesFromImageData(imgData, {
          formats: WASM_FORMATS,
          binarizer: 'LocalAverage',
          tryHarder: mode !== 0,
          tryDenoise: mode >= 2,
          tryRotate: true,
          tryInvert: true,
          tryDownscale: true,
          maxNumberOfSymbols: 1
        }).then(function(hits){
          wasmBusy = false;
          if (!scanResolved && myToken === openToken && Array.isArray(hits) && hits.length > 0 && hits[0].text) {
            onSuccess(hits[0].text);
          }
        }).catch(function(){ wasmBusy = false; });
      } catch (_) {
        wasmBusy = false;
      }
    }, wasmInterval);
  }

  function stopEngines(){
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (wasmLoopTimer) {
      clearInterval(wasmLoopTimer);
      wasmLoopTimer = null;
    }
    if (distGuideTimer) {
      clearInterval(distGuideTimer);
      distGuideTimer = null;
    }
    if (afPulseTimeout) {
      clearTimeout(afPulseTimeout);
      afPulseTimeout = null;
    }
  }

  /**
   * Fast Multi-Scale Gallery Photo Scanner (Native Barhopper + C++ WebAssembly ZXing)
   */
  async function scanUploadedFileMacro(file, handleSuccess){
    updateStatus('Scanning photo…', false);
    ensureDecoders();
    await ensureWasmEngineLoaded();

    if (wasmReady && window.ZXingWASM && typeof window.ZXingWASM.readBarcodesFromImageFile === 'function') {
      try {
        const hits = await window.ZXingWASM.readBarcodesFromImageFile(file, {
          formats: WASM_FORMATS,
          tryHarder: true,
          tryRotate: true,
          tryInvert: true,
          tryDownscale: true,
          maxNumberOfSymbols: 1
        });
        if (Array.isArray(hits) && hits.length > 0 && hits[0].text) {
          handleSuccess(hits[0].text);
          return;
        }
      } catch (_) {}
    }

    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise(function(resolve, reject){
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });

      if (nativeDetector) {
        try {
          const direct = await nativeDetector.detect(img);
          if (direct && direct.length > 0 && direct[0].rawValue) {
            URL.revokeObjectURL(url);
            handleSuccess(direct[0].rawValue);
            return;
          }
        } catch (_) {}
      }

      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      for (const sc of [1.0, 1.8, 2.8]) {
        const cw = Math.floor(iw / sc);
        const ch = Math.floor(ih / sc);
        const sx = Math.floor((iw - cw) * 0.5);
        const sy = Math.floor((ih - ch) * 0.5);
        roiCtx.drawImage(img, sx, sy, cw, ch, 0, 0, 480, 480);
        if (nativeDetector) {
          try {
            const hits = await nativeDetector.detect(roiCanvas);
            if (hits && hits.length > 0 && hits[0].rawValue) {
              URL.revokeObjectURL(url);
              handleSuccess(hits[0].rawValue);
              return;
            }
          } catch (_) {}
        }
        if (wasmReady && window.ZXingWASM) {
          try {
            const imgData = roiCtx.getImageData(0, 0, 480, 480);
            const zHits = await window.ZXingWASM.readBarcodesFromImageData(imgData, {
              formats: WASM_FORMATS,
              tryHarder: true,
              tryRotate: true,
              tryInvert: true,
              maxNumberOfSymbols: 1
            });
            if (Array.isArray(zHits) && zHits.length > 0 && zHits[0].text) {
              URL.revokeObjectURL(url);
              handleSuccess(zHits[0].text);
              return;
            }
          } catch (_) {}
        }
      }
      URL.revokeObjectURL(url);
    } catch (_) {}

    updateStatus('No QR found in photo', false);
    if (window.say) window.say('Could not detect a QR code or barcode in that image.');
  }

  window.closeQrScanner = function(){
    openToken++;
    stopEngines();
    activeVideoTrack = null;
    activeVideoEl = null;
    if (activeStream) {
      try { activeStream.getTracks().forEach(function(t){ t.stop(); }); } catch (_) {}
      activeStream = null;
    }
    const modal = document.getElementById('glQrScannerModal');
    if (modal) modal.remove();
  };

  window.openQrScannerForQuickTag = function(){
    const input = document.getElementById('rbQuickTagInput');
    window.openQrScanner({
      title: 'Scan Tag QR / Barcode',
      onScan: function(code){
        if (window.glAcClose) window.glAcClose();
        const form = document.getElementById('customerSaleForm');
        if (form) form.dataset.entryDirty = '1';
        const liveIn = document.getElementById('rbQuickTagInput') || input;
        if (liveIn) liveIn.value = code;
        if (window.rbQuickTagScan) window.rbQuickTagScan(code);
      }
    });
  };

  window.openQrScannerForQuote = function(){
    const input = document.getElementById('rcQuoteTagInput');
    window.openQrScanner({
      title: 'Scan Tag QR / Barcode',
      onScan: function(code){
        if (window.glAcClose) window.glAcClose();
        const form = document.getElementById('rcEstimateForm');
        if (form) form.dataset.entryDirty = '1';
        const liveIn = document.getElementById('rcQuoteTagInput') || input;
        if (liveIn) liveIn.value = code;
        if (window.rcQuoteLoadTag) window.rcQuoteLoadTag();
      }
    });
  };

  window.openQrScannerForQuoteRow = function(btn){
    const origRow = btn?.closest('tr.rc-quote-row');
    const allRows = Array.from(document.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row'));
    const rowIdx = origRow ? allRows.indexOf(origRow) : 0;
    const origTagIn = origRow?.querySelector('[data-q="tagCode"]');
    window.openQrScanner({
      title: 'Scan Tag QR / Barcode',
      onScan: function(code){
        const form = document.getElementById('rcEstimateForm');
        if (form) form.dataset.entryDirty = '1';
        const liveRow = (origRow && origRow.isConnected)
          ? origRow
          : (document.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row')[Math.max(0, rowIdx)] || null);
        const tagIn = (origTagIn && origTagIn.isConnected) ? origTagIn : liveRow?.querySelector('[data-q="tagCode"]');
        if (tagIn) {
          tagIn.value = code;
          if (typeof window.rcQuoteRowTagChanged === 'function') {
            window.rcQuoteRowTagChanged(tagIn);
          } else {
            const clean = String(code).trim().toLowerCase();
            const matched = (typeof rcDocs === 'function')
              ? rcDocs('retail-tagging').find(t => String(t.tagCode || '').toLowerCase() === clean || String(t.huid || '').toLowerCase() === clean)
              : null;
            if (matched && liveRow) {
              const setQ = (k, v) => { const el = liveRow.querySelector('[data-q="'+k+'"]'); if (el && v !== undefined) el.value = v; };
              setQ('product', matched.product || '');
              setQ('metalType', matched.metalType || 'Gold');
              setQ('purity', matched.purity || 92);
              setQ('grossWeight', matched.grossWeight || 0);
              setQ('stoneWeight', matched.stoneWeight || matched.lessWeight || 0);
              setQ('netWeight', matched.netWeight || Math.max(0, (Number(matched.grossWeight)||0) - (Number(matched.lessWeight)||0)));
              setQ('wastageMode', matched.wastageMode || 'percent');
              setQ('wastage', matched.wastage || 0);
              setQ('makingMode', matched.makingMode || 'piece');
              setQ('makingRate', matched.makingRate || 0);
              if (window.rcQuoteRowCalc) window.rcQuoteRowCalc(tagIn);
            }
          }
        }
      }
    });
  };

  window.openQrScannerForTagRow = function(btn){
    if (!btn) return;
    const rbRow = btn.closest('.rb-item');
    if (rbRow) {
      const rbRows = Array.from(document.querySelectorAll('#customerSaleForm .rb-item'));
      const rbIdx = rbRows.indexOf(rbRow);
      const origIn = rbRow.querySelector('[data-item="tagCode"]');
      window.openQrScanner({
        title: 'Scan Tag QR / Barcode',
        onScan: function(code){
          const form = document.getElementById('customerSaleForm');
          if (form) form.dataset.entryDirty = '1';
          const liveRow = (rbRow && rbRow.isConnected) ? rbRow : document.querySelectorAll('#customerSaleForm .rb-item')[Math.max(0, rbIdx)];
          const tagIn = (origIn && origIn.isConnected) ? origIn : liveRow?.querySelector('[data-item="tagCode"]');
          if (tagIn) {
            tagIn.value = code;
            if (typeof window.rbTagRowChanged === 'function') window.rbTagRowChanged(tagIn);
            else tagIn.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      });
      return;
    }

    const tagRow = btn.closest('.rc-tag-row');
    const tagRowIdx = tagRow ? Array.from(document.querySelectorAll('#rcTagRows .rc-tag-row')).indexOf(tagRow) : -1;
    const origField = btn.closest('.rc-scan-wrap')?.querySelector('input');
    if (!origField) return;
    window.openQrScanner({
      title: 'Scan Tag QR / Barcode',
      onScan: function(code){
        const liveRow = (tagRow && tagRow.isConnected)
          ? tagRow
          : (tagRowIdx >= 0 ? document.querySelectorAll('#rcTagRows .rc-tag-row')[tagRowIdx] : null);
        const field = (origField && origField.isConnected)
          ? origField
          : (liveRow?.querySelector('[data-tag="tagCode"]') || origField);
        if (!field) return;
        const hostForm = field.closest('form');
        if (hostForm) hostForm.dataset.entryDirty = '1';
        field.value = code;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        if (window.say) window.say('✓ Scanned Tag: ' + code);
      }
    });
  };

  window.rcScanTag = function(){ window.openQrScannerForQuote(); };
  window.rcScanTagForQuote = function(){ window.openQrScannerForQuote(); };
  window.rcScanTagRow = function(btn){ window.openQrScannerForTagRow(btn); };

  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') window.closeQrScanner();
  });

  // =========================================================================
  // UNIVERSAL HARDWARE BARCODE / QR SCANNER ENGINE (USB HID + BLUETOOTH HID + USB SERIAL)
  // Plug & Scan support for Honeywell, Zebra, TVS, Rugtek, Pegasus, Symbol & Generic 2D QR Guns!
  // =========================================================================
  const HW_PREF_KEY = 'gl_hw_scanner_pref_v1';
  let hwSerialPort = null;
  let hwSerialReader = null;
  let hwSerialActive = false;
  let hwHidBuf = '';
  let hwHidLastTs = 0;
  let hwHidStartTs = 0;
  let hwHidTimer = null;

  function getHwPref(){
    try {
      const r = JSON.parse(localStorage.getItem(HW_PREF_KEY) || '{}') || {};
      return {
        enabled: r.enabled !== false,
        beep: r.beep !== false,
        suffix: ['enter', 'tab', 'both'].includes(r.suffix) ? r.suffix : 'both',
        connectionMode: ['auto', 'usb-hid', 'bt-hid', 'usb-serial'].includes(r.connectionMode) ? r.connectionMode : 'auto',
        deviceName: String(r.deviceName || ''),
        lastCode: String(r.lastCode || ''),
        lastAt: Number(r.lastAt) || 0
      };
    } catch (_) {
      return { enabled: true, beep: true, suffix: 'both', connectionMode: 'auto', deviceName: '', lastCode: '', lastAt: 0 };
    }
  }
  function setHwPref(patch){
    const next = Object.assign(getHwPref(), patch || {});
    try { localStorage.setItem(HW_PREF_KEY, JSON.stringify(next)); } catch (_) {}
    return next;
  }

  function dispatchHardwareScan(rawCode, sourceLabel, elapsedMs){
    const code = String(rawCode || '').replace(/[\r\n\t]/g, '').trim();
    if (!code || code.length < 2) return;
    const pref = getHwPref();
    setHwPref({ lastCode: code, lastAt: Date.now() });
    if (pref.beep) playScanBeep();
    if (window.glAcClose) window.glAcClose();

    // 1. If Settings Hardware Scanner Test box is open & focused (or visible on Settings), show instant verification!
    const testEl = document.getElementById('glHwScannerTestInput');
    const testRes = document.getElementById('glHwScannerTestResult');
    if (testEl && (document.activeElement === testEl || testEl.offsetParent !== null)) {
      testEl.value = code;
      if (testRes) {
        testRes.style.color = '#15803d';
        testRes.textContent = '✓ Connected (' + (sourceLabel || 'USB/BT HID') + (elapsedMs ? (' · ' + elapsedMs + 'ms') : '') + ') — Scanned: ' + code;
      }
      return;
    }

    // 2. If a tag code input on the current page is focused, populate & trigger its exact handler
    const act = document.activeElement;
    if (act && act.tagName === 'INPUT') {
      if (act.id === 'rbQuickTagInput') {
        act.value = code;
        if (window.rbQuickTagScan) window.rbQuickTagScan(code);
        return;
      }
      if (act.id === 'rcQuoteTagInput') {
        act.value = code;
        if (window.rcQuoteLoadTag) window.rcQuoteLoadTag();
        return;
      }
      if (act.id === 'svScanInput') {
        act.value = code;
        act.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        return;
      }
      if (act.dataset && act.dataset.item === 'tagCode') {
        act.value = code;
        if (typeof window.rbTagRowChanged === 'function') window.rbTagRowChanged(act);
        else act.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
    }

    // 3. Auto-route to active visible Sales / Estimation / Stock Verification scan box (Hands-Free POS Scan!)
    const rbIn = document.getElementById('rbQuickTagInput');
    if (rbIn && rbIn.offsetParent !== null) {
      rbIn.value = code;
      if (window.rbQuickTagScan) window.rbQuickTagScan(code);
      return;
    }
    const rcIn = document.getElementById('rcQuoteTagInput');
    if (rcIn && rcIn.offsetParent !== null) {
      rcIn.value = code;
      if (window.rcQuoteLoadTag) window.rcQuoteLoadTag();
      return;
    }
    const svIn = document.getElementById('svScanInput');
    if (svIn && svIn.offsetParent !== null) {
      svIn.value = code;
      svIn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return;
    }
    if (window.say) window.say('✓ Hardware Scan (' + (sourceLabel || 'USB/BT') + '): ' + code);
  }

  // Global HID Keyboard-Wedge Capture (works with EVERY USB & Bluetooth 1D/2D Barcode & QR Scanner!)
  document.addEventListener('keydown', function(e){
    const pref = getHwPref();
    if (!pref.enabled) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const now = performance.now();
    const isEndKey = (e.key === 'Enter' && (pref.suffix === 'enter' || pref.suffix === 'both'))
      || (e.key === 'Tab' && (pref.suffix === 'tab' || pref.suffix === 'both'));

    if (isEndKey) {
      const elapsed = Math.round(now - hwHidStartTs);
      const isFastBurst = hwHidBuf.length >= 3 && (now - hwHidLastTs) < 120 && elapsed < Math.max(450, hwHidBuf.length * 70);
      if (isFastBurst) {
        const scanned = hwHidBuf;
        hwHidBuf = '';
        hwHidStartTs = 0;
        if (hwHidTimer) { clearTimeout(hwHidTimer); hwHidTimer = null; }
        const act = document.activeElement;
        const isGenericTextInput = act && ['INPUT', 'TEXTAREA', 'SELECT'].includes(act.tagName)
          && !['rbQuickTagInput', 'rcQuoteTagInput', 'svScanInput', 'glHwScannerTestInput'].includes(act.id)
          && !(act.dataset && act.dataset.item === 'tagCode');
        if (!isGenericTextInput) {
          e.preventDefault();
          e.stopPropagation();
          dispatchHardwareScan(scanned, pref.connectionMode === 'bt-hid' ? 'Bluetooth HID' : 'USB/BT HID', elapsed);
        }
        return;
      }
      hwHidBuf = '';
      return;
    }

    if (e.key && e.key.length === 1) {
      if (!hwHidBuf || (now - hwHidLastTs) > 85) {
        hwHidBuf = e.key;
        hwHidStartTs = now;
      } else {
        hwHidBuf += e.key;
      }
      hwHidLastTs = now;
      if (hwHidTimer) clearTimeout(hwHidTimer);
      hwHidTimer = setTimeout(function(){ hwHidBuf = ''; }, 320);
    }
  }, true);

  async function connectUsbSerialScanner(){
    if (!('serial' in navigator)) {
      if (window.say) window.say('Your USB / Bluetooth scanner works automatically in Plug & Scan (HID) mode! Just plug in USB or pair Bluetooth and scan any tag.');
      return { ok: false, fallbackHid: true };
    }
    try {
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 9600 });
      hwSerialPort = port;
      hwSerialActive = true;
      const info = port.getInfo ? port.getInfo() : {};
      const devLabel = info.usbVendorId ? ('USB Scanner (VID:' + info.usbVendorId.toString(16).toUpperCase() + ')') : 'USB Serial Scanner';
      setHwPref({ enabled: true, connectionMode: 'usb-serial', deviceName: devLabel });
      if (window.say) window.say('✓ Connected ' + devLabel + ' — ready to scan QR & Barcodes!');
      const decoder = new TextDecoderStream();
      port.readable.pipeTo(decoder.writable).catch(function(){});
      hwSerialReader = decoder.readable.getReader();
      let lineBuf = '';
      (async function readLoop(){
        try {
          while (hwSerialActive) {
            const res = await hwSerialReader.read();
            if (res.done) break;
            lineBuf += String(res.value || '');
            const parts = lineBuf.split(/[\r\n]+/);
            lineBuf = parts.pop() || '';
            parts.forEach(function(p){ if (p.trim()) dispatchHardwareScan(p.trim(), 'USB Serial', 10); });
          }
        } catch (_) {}
        hwSerialActive = false;
      })();
      return { ok: true, name: devLabel };
    } catch (err) {
      if (err && err.name === 'NotFoundError') return { ok: false, cancelled: true };
      if (window.say) window.say('USB Serial not used — Plug & Scan USB HID mode is already active! Scan directly into any screen.');
      return { ok: false, error: err?.message || 'Cancelled' };
    }
  }

  async function pairBluetoothScanner(){
    // Native Android Bluetooth settings shortcut OR Web Bluetooth pairing prompt + HID auto-ready!
    if (window.GoldleafBluetooth && typeof window.GoldleafBluetooth.openBluetoothSettings === 'function') {
      try {
        window.GoldleafBluetooth.openBluetoothSettings();
        setHwPref({ enabled: true, connectionMode: 'bt-hid' });
        if (window.say) window.say('Pair your Bluetooth Barcode / QR Scanner in Phone Bluetooth Settings — once paired, Goldleaf catches scans automatically!');
        return { ok: true, mode: 'android-bt-settings' };
      } catch (_) {}
    }
    if (navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function') {
      try {
        const dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true });
        if (dev && dev.name) {
          setHwPref({ enabled: true, connectionMode: 'bt-hid', deviceName: dev.name });
          if (window.say) window.say('✓ Bluetooth Scanner "' + dev.name + '" paired! Point & scan any jewellery tag.');
          return { ok: true, name: dev.name };
        }
      } catch (err) {
        if (err && err.name === 'NotFoundError') return { ok: false, cancelled: true };
      }
    }
    setHwPref({ enabled: true, connectionMode: 'bt-hid' });
    if (window.say) window.say('Pair your Bluetooth Barcode/QR Scanner in Windows/Phone Bluetooth Settings (HID mode) — Goldleaf automatically receives every scan!');
    return { ok: true, mode: 'hid-ready' };
  }

  window.glHardwareScanner = {
    getPref: getHwPref,
    setPref: setHwPref,
    connectUsbSerial: connectUsbSerialScanner,
    pairBluetooth: pairBluetoothScanner,
    isSerialConnected: function(){ return !!hwSerialActive; },
    simulateTest: function(code){ dispatchHardwareScan(code || 'GL-TEST-01', 'Test Scan', 12); }
  };
})();
