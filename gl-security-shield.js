/* Goldleaf ERP Security Shield: Screenshot Deterrence, Anti-Mirroring & Privacy Mask */
(function () {
  if (window.__glSecurityShieldLoaded) return;
  window.__glSecurityShieldLoaded = true;

  // 1. Prevent third-party iframe mirroring / clickjacking
  try {
    if (window.top !== window.self && window.top.location.origin !== window.location.origin) {
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px"><h2>Goldleaf ERP · Direct Access Only</h2><p>Embedding or mirroring this application is disabled for security.</p></div></body>';
      return;
    }
  } catch (_) {
    try {
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px"><h2>Goldleaf ERP · Direct Access Only</h2><p>Embedding or mirroring this application is disabled for security.</p></div></body>';
      return;
    } catch (_) {}
  }

  // 2. Inject non-selection, privacy blur & subtle watermark styles (exempts inputs & @media print)
  const style = document.createElement('style');
  style.id = 'glSecurityShieldCss';
  style.textContent = `
    @media screen {
      body { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
      input, textarea, select, [contenteditable="true"], .allow-select { -webkit-user-select: text !important; user-select: text !important; -webkit-touch-callout: default !important; }
      body.gl-privacy-masked > *:not(#glPrivacyCurtain) { filter: blur(18px) brightness(0.45) !important; transition: filter 0.12s ease; }
      #glPrivacyCurtain { position: fixed; inset: 0; z-index: 2147483646; display: none; align-items: center; justify-content: center; background: rgba(11, 29, 22, 0.92); color: #f6e7be; font-family: system-ui, sans-serif; text-align: center; padding: 24px; }
      body.gl-privacy-masked #glPrivacyCurtain { display: flex; }
      #glSecurityWatermark { position: fixed; inset: 0; z-index: 2147483640; pointer-events: none; overflow: hidden; opacity: 0.032; background-repeat: repeat; }
    }
    @media print {
      body.gl-privacy-masked > * { filter: none !important; }
      #glPrivacyCurtain, #glSecurityWatermark { display: none !important; }
    }
  `;
  (document.head || document.documentElement).appendChild(style);

  function ensureCurtain() {
    if (!document.body) return null;
    let el = document.getElementById('glPrivacyCurtain');
    if (!el) {
      el = document.createElement('div');
      el.id = 'glPrivacyCurtain';
      el.innerHTML = '<div><div style="font-size:34px;margin-bottom:8px">🔒</div><h2 style="margin:0 0 6px;font-size:18px;color:#f6d97e">Goldleaf ERP · Screen Protected</h2><p style="margin:0;font-size:13px;opacity:.85">Screen capture and background mirroring are restricted. Return focus to continue.</p></div>';
      document.body.appendChild(el);
    }
    return el;
  }

  let flashTimer = null;
  function flashShield(msg) {
    ensureCurtain();
    document.body?.classList.add('gl-privacy-masked');
    try { if (navigator.clipboard?.writeText) navigator.clipboard.writeText('').catch(() => {}); } catch (_) {}
    if (typeof window.say === 'function' && msg) { try { window.say(msg); } catch (_) {} }
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      if (document.hasFocus() && !document.hidden) document.body?.classList.remove('gl-privacy-masked');
    }, 1800);
  }

  // 3. Block right-click context menu & drag-copy outside form inputs
  document.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault();
  }, true);

  document.addEventListener('dragstart', function (e) {
    if (e.target && e.target.closest('input, textarea')) return;
    e.preventDefault();
  }, true);

  // 4. Block PrintScreen, DevTools, View Source & Save Page shortcuts
  document.addEventListener('keydown', function (e) {
    const k = String(e.key || '').toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (k === 'printscreen' || e.keyCode === 44) {
      e.preventDefault();
      flashShield('Screenshots are restricted on Goldleaf ERP.');
      return;
    }
    if (k === 'f12') {
      e.preventDefault();
      return;
    }
    if (ctrl && e.shiftKey && ['i', 'j', 'c', 's'].includes(k)) {
      e.preventDefault();
      if (k === 's') flashShield('Screen capture shortcut is disabled on Goldleaf ERP.');
      return;
    }
    if (ctrl && ['u', 's'].includes(k)) {
      e.preventDefault();
      return;
    }
  }, true);

  document.addEventListener('keyup', function (e) {
    if (String(e.key || '').toLowerCase() === 'printscreen' || e.keyCode === 44) {
      flashShield('Screenshots are restricted on Goldleaf ERP.');
    }
  }, true);

  // 5. Privacy-blur when tab is hidden (prevents background tab capture / snipping switch)
  document.addEventListener('visibilitychange', function () {
    if (!document.body) return;
    if (document.hidden) {
      ensureCurtain();
      document.body.classList.add('gl-privacy-masked');
    } else {
      document.body.classList.remove('gl-privacy-masked');
    }
  });
})();
