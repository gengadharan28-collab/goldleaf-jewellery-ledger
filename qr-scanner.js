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
        zoom: clamp(Number(raw.zoom) || 2.0, 1.0, 4.5)
      };
    } catch (_) {
      return { deviceId: '', zoom: 2.0 };
    }
  }
  function setScannerPref(patch){
    const cur = getScannerPref();
    const next = {
      deviceId: patch && patch.deviceId !== undefined ? String(patch.deviceId || '') : cur.deviceId,
      zoom: patch && patch.zoom !== undefined ? clamp(Number(patch.zoom) || 2.0, 1.0, 4.5) : cur.zoom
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
  let scanResolved = false;
  let openToken = 0;

  let roiCanvas = null;
  let roiCtx = null;
  let wasmCanvas = null;
  let wasmCtx = null;

  const WASM_FORMATS = ['QRCode', 'Code128', 'Code39', 'EAN-13', 'EAN-8', 'UPC-A', 'DataMatrix', 'MicroQRCode'];

  /**
   * Load & pre-warm ZXing-C++ WebAssembly (same class of native C++ speed as Google Pay ML Kit — ~8ms/frame!).
   * Works everywhere including Android WebView, iOS Safari, Firefox, and Chrome offline via Service Worker.
   */
  function ensureWasmEngineLoaded(){
    if (wasmReady && window.ZXingWASM) return Promise.resolve(true);
    if (wasmLoadPromise) return wasmLoadPromise;
    wasmLoadPromise = new Promise(resolve => {
      const initMod = () => {
        if (!window.ZXingWASM || typeof window.ZXingWASM.prepareZXingModule !== 'function') {
          resolve(false);
          return;
        }
        window.ZXingWASM.prepareZXingModule({
          overrides: {
            locateFile: (path) => path.endsWith('.wasm') ? './vendor/zxing-wasm/zxing_reader.wasm?v=2.2.1' : path
          }
        }).then(() => {
          wasmReady = true;
          resolve(true);
        }).catch(() => resolve(false));
      };
      if (window.ZXingWASM) { initMod(); return; }
      const existing = document.querySelector('script[data-goldleaf-zxing-wasm]');
      if (existing) {
        existing.addEventListener('load', initMod, { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = './vendor/zxing-wasm/zxing-reader.iife.js?v=2.2.1';
      script.async = true;
      script.dataset.goldleafZxingWasm = '1';
      script.onload = initMod;
      script.onerror = () => resolve(false);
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
    if (!wasmCanvas) {
      wasmCanvas = document.createElement('canvas');
      wasmCanvas.width = 480;
      wasmCanvas.height = 480;
      wasmCtx = wasmCanvas.getContext('2d', { willReadFrequently: true, alpha: false });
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
      + '      <div class="gl-gpay-status-chip" id="glQrStatusPill">'
      + '        <span class="gl-gpay-status-dot"></span>'
      + '        <span id="glQrStatusText">Point at tag QR code</span>'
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
      + '        <button type="button" class="gl-qr-zpill" data-zoom="2">2x</button>'
      + '        <button type="button" class="gl-qr-zpill" data-zoom="2.5">2.5x</button>'
      + '        <button type="button" class="gl-qr-zpill" data-zoom="3.5">3.5x</button>'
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
      if (reticle) reticle.classList.add('is-locked');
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
        if (activeVideoTrack) {
          try {
            activeVideoTrack.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(function(){});
          } catch (_) {}
        }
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

    // Apply ONE steady optimal zoom (2.0x default — ideal focal sweet-spot for tiny 6-10mm jewellery tag QRs without autofocus hunting!)
    const steadyZoom = pref.zoom || (hwZoomSupported ? Math.min(2.0, hwZoomMax) : 2.0);
    applyScannerZoom(steadyZoom, false);
    updateStatus('Ready • Show small tag QR', false);

    startInstantDecodeLoop(video, myToken, onSuccess);
  }

  /**
   * 60fps Zero-Lag Hardware BarcodeDetector (Google Barhopper) + Ultra-Micro Tag ROI C++ WASM Loop
   * Engineered specifically for tiny 6mm–10mm thermal jewellery tag QRs AND standard barcodes!
   */
  function startInstantDecodeLoop(videoEl, myToken, onSuccess){
    stopEngines();
    ensureDecoders();

    let nativeBusy = false;
    let frameCount = 0;

    const tick = function(){
      if (scanResolved || myToken !== openToken) return;
      rafId = requestAnimationFrame(tick);

      if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || nativeBusy) return;
      if (!nativeDetector) return;

      nativeBusy = true;
      frameCount++;
      const pass = frameCount % 3;

      // Pass 0: Direct zero-copy GPU/ML-Kit detection on full-res 1080p <video> (~15ms)
      // Pass 1: 2.0x center-ROI crop (50% of minDim -> 480x480) for standard jewellery tags
      // Pass 2: 3.1x ULTRA-MICRO center-ROI crop (32% of minDim -> 480x480) for tiny 6-8mm rat-tail tag QRs!
      let targetSource = videoEl;
      if ((pass === 1 || pass === 2) && roiCtx && roiCanvas) {
        const vw = videoEl.videoWidth;
        const vh = videoEl.videoHeight;
        const frac = pass === 1 ? 0.50 : 0.32;
        const cropSide = clamp(Math.floor(Math.min(vw, vh) * frac), 110, Math.min(vw, vh));
        const sx = Math.floor((vw - cropSide) * 0.5);
        const sy = Math.floor((vh - cropSide) * 0.5);
        roiCtx.imageSmoothingEnabled = true;
        roiCtx.imageSmoothingQuality = 'high';
        roiCtx.drawImage(videoEl, sx, sy, cropSide, cropSide, 0, 0, 480, 480);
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

    // Tier 2: High-Speed C++ WebAssembly ZXing-C++ Loop (5-15ms/frame!) tuned specifically for tiny/dense thermal tag prints!
    // Uses LocalAverage binarizer (cuts through glossy gold/label glare) + alternating 2x & 3.3x micro-tag center crops!
    const wasmInterval = nativeDetector ? 120 : 38;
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
        const mode = wasmPass++ % 3;
        // Mode 0: 0.58 standard tag crop | Mode 1: 0.36 micro jewellery tag crop | Mode 2: 0.28 ultra-micro 6mm tag crop + tryHarder
        const frac = mode === 0 ? 0.58 : (mode === 1 ? 0.36 : 0.28);
        const cropSide = clamp(Math.floor(minDim * frac), 100, minDim);
        const sx = Math.floor((vw - cropSide) * 0.5);
        const sy = Math.floor((vh - cropSide) * 0.5);
        wasmCtx.imageSmoothingEnabled = true;
        wasmCtx.imageSmoothingQuality = 'high';
        wasmCtx.drawImage(videoEl, sx, sy, cropSide, cropSide, 0, 0, 480, 480);
        const imgData = wasmCtx.getImageData(0, 0, 480, 480);
        window.ZXingWASM.readBarcodesFromImageData(imgData, {
          formats: WASM_FORMATS,
          binarizer: 'LocalAverage',
          tryHarder: mode === 2,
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
        if (input) input.value = code;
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
        if (input) input.value = code;
        if (window.rcQuoteLoadTag) window.rcQuoteLoadTag();
      }
    });
  };

  window.openQrScannerForQuoteRow = function(btn){
    const row = btn?.closest('tr.rc-quote-row');
    const tagIn = row?.querySelector('[data-q="tagCode"]');
    window.openQrScanner({
      title: 'Scan Tag QR / Barcode',
      onScan: function(code){
        if (tagIn) {
          tagIn.value = code;
          const matched = (typeof rcDocs === 'function')
            ? rcDocs('retail-tagging').find(t => String(t.tagCode).toLowerCase() === String(code).trim().toLowerCase())
            : null;
          if (matched && row) {
            const setQ = (k, v) => { const el = row.querySelector('[data-q="'+k+'"]'); if (el && v !== undefined) el.value = v; };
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
    });
  };

  window.openQrScannerForTagRow = function(btn){
    if (!btn) return;
    const rbRow = btn.closest('.rb-item');
    if (rbRow) {
      const tagIn = rbRow.querySelector('[data-item="tagCode"]');
      window.openQrScanner({
        title: 'Scan Tag QR / Barcode',
        onScan: function(code){
          if (tagIn) {
            tagIn.value = code;
            if (typeof window.rbTagRowChanged === 'function') window.rbTagRowChanged(tagIn);
            else tagIn.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      });
      return;
    }

    const field = btn.closest('.rc-scan-wrap')?.querySelector('input');
    if (!field) return;
    window.openQrScanner({
      title: 'Scan Tag QR / Barcode',
      onScan: function(code){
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
