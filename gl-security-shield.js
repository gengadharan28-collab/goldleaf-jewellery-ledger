/* Goldleaf ERP Security Shield v2: Anti-Mirroring, AI-Crawler Deterrence, Forensic Watermark & Instant Push Alerts */
(function () {
  if (window.__glSecurityShieldLoaded) return;
  window.__glSecurityShieldLoaded = true;

  const ALLOWED_HOSTS = ['gengadharan28-collab.github.io', 'localhost', '127.0.0.1', ''];
  const ALERT_STORAGE_KEY = 'goldleaf-security-alerts';
  const lastAlertMap = {};

  function logAndNotifySecurity(eventType, detail, critical = true) {
    const now = Date.now();
    if (lastAlertMap[eventType] && now - lastAlertMap[eventType] < 8000) return;
    lastAlertMap[eventType] = now;
    const entry = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('sec-' + now),
      at: new Date().toISOString(),
      ist: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
      eventType,
      detail: String(detail || ''),
      shop: (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || 'Unknown Shop',
      user: (typeof session !== 'undefined' && session?.user?.email) || 'Guest / Unauthenticated',
      page: (typeof page !== 'undefined' && page) || location.pathname,
      host: location.host || 'local',
      ua: (navigator.userAgent || '').slice(0, 120)
    };
    try {
      const list = JSON.parse(localStorage.getItem(ALERT_STORAGE_KEY) || '[]');
      list.unshift(entry);
      localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
    } catch (_) {}
    try {
      if (typeof db !== 'undefined' && db) {
        if (!Array.isArray(db.securityAlerts)) db.securityAlerts = [];
        db.securityAlerts.unshift(entry);
        db.securityAlerts = db.securityAlerts.slice(0, 100);
        if (typeof window.save === 'function' && typeof session !== 'undefined' && session) window.save();
      }
    } catch (_) {}
    try {
      if (typeof window.glNotifyDevice === 'function') {
        window.glNotifyDevice(
          '🚨 Goldleaf Security Alert: ' + eventType,
          entry.shop + ' (' + entry.user + ') · ' + detail + ' · ' + entry.ist,
          'gl-sec-' + eventType.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          'Dashboard',
          critical
        );
      }
    } catch (_) {}
  }
  window.glReportSecurityEvent = logAndNotifySecurity;

  // 1. Domain / Origin Lock — block unauthorized cloned mirrors
  try {
    const h = String(location.hostname || '').toLowerCase();
    if (h && !ALLOWED_HOSTS.includes(h) && !h.endsWith('.goldleaf.app')) {
      logAndNotifySecurity('Unauthorized Mirror Domain', 'Blocked access from cloned host: ' + h, true);
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px;max-width:460px"><div style="font-size:42px">🛡️</div><h2 style="color:#fde68a">Goldleaf ERP · Unauthorized Mirror Blocked</h2><p>This software is licensed exclusively for official Goldleaf domains. This mirror attempt has been logged.</p></div></body>';
      return;
    }
  } catch (_) {}

  // 2. Prevent third-party iframe mirroring / clickjacking
  try {
    if (window.top !== window.self && window.top.location.origin !== window.location.origin) {
      logAndNotifySecurity('Iframe Mirror Blocked', 'Cross-origin iframe embedding attempted', true);
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px"><h2>Goldleaf ERP · Direct Access Only</h2><p>Embedding or mirroring this application is disabled for security.</p></div></body>';
      return;
    }
  } catch (_) {
    try {
      logAndNotifySecurity('Iframe Mirror Blocked', 'Cross-origin iframe embedding attempted', true);
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px"><h2>Goldleaf ERP · Direct Access Only</h2><p>Embedding or mirroring this application is disabled for security.</p></div></body>';
      return;
    } catch (_) {}
  }

  // 3. Block known AI scraper / site-mirror bots by User-Agent
  try {
    const ua = String(navigator.userAgent || '');
    if (/HTTrack|WebCopier|SiteSucker|Teleport|Offline Explorer|GPTBot|ChatGPT-User|ClaudeBot|Anthropic|PerplexityBot|CCBot|Bytespider|Scrapy|Wget|curl\//i.test(ua)) {
      logAndNotifySecurity('AI / Scraper Bot Blocked', 'Blocked automated crawler: ' + ua.slice(0, 60), true);
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px"><h2>Goldleaf ERP · Automated Access Denied</h2><p>Automated scraping, AI mirroring, and offline copying are strictly prohibited.</p></div></body>';
      return;
    }
  } catch (_) {}

  // 4. Inject non-selection, privacy blur & forensic watermark styles (exempts inputs & @media print)
  const style = document.createElement('style');
  style.id = 'glSecurityShieldCss';
  style.textContent = `
    @media screen {
      body { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
      input, textarea, select, [contenteditable="true"], .allow-select { -webkit-user-select: text !important; user-select: text !important; -webkit-touch-callout: default !important; }
      body.gl-privacy-masked > *:not(#glPrivacyCurtain) { filter: blur(18px) brightness(0.45) !important; transition: filter 0.12s ease; }
      #glPrivacyCurtain { position: fixed; inset: 0; z-index: 2147483646; display: none; align-items: center; justify-content: center; background: rgba(11, 29, 22, 0.94); color: #f6e7be; font-family: system-ui, sans-serif; text-align: center; padding: 24px; }
      body.gl-privacy-masked #glPrivacyCurtain { display: flex; }
      #glSecurityWatermark { position: fixed; inset: 0; z-index: 2147483640; pointer-events: none; overflow: hidden; opacity: 0.045; background-repeat: repeat; }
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
      el.innerHTML = '<div><div style="font-size:34px;margin-bottom:8px">🔒</div><h2 style="margin:0 0 6px;font-size:18px;color:#f6d97e">Goldleaf ERP · Screen Protected</h2><p style="margin:0;font-size:13px;opacity:.85">Screen capture, AI mirroring, and source inspection are restricted and logged. Return focus to continue.</p></div>';
      document.body.appendChild(el);
    }
    return el;
  }

  // 5. Dynamic Forensic Watermark (Shop Name + User Email + Date — deters phone-camera leaks)
  function updateWatermark() {
    if (!document.body) return;
    let wm = document.getElementById('glSecurityWatermark');
    if (!wm) {
      wm = document.createElement('div');
      wm.id = 'glSecurityWatermark';
      document.body.appendChild(wm);
    }
    const shop = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) ? goldleafContext.shop_name : 'Goldleaf ERP';
    const usr = (typeof session !== 'undefined' && session?.user?.email) ? session.user.email : '';
    const txt = (shop + (usr ? ' · ' + usr : '') + ' · PROTECTED').replace(/[<>&"]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><text x="160" y="95" fill="#7c6c46" font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle" transform="rotate(-24 160 95)">${txt}</text></svg>`;
    wm.style.backgroundImage = 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")';
  }
  window.addEventListener('DOMContentLoaded', () => { updateWatermark(); setInterval(updateWatermark, 15000); });

  let flashTimer = null;
  function flashShield(msg, eventType) {
    ensureCurtain();
    document.body?.classList.add('gl-privacy-masked');
    try { if (navigator.clipboard?.writeText) navigator.clipboard.writeText('').catch(() => {}); } catch (_) {}
    if (eventType) logAndNotifySecurity(eventType, msg || 'Restricted action blocked', true);
    if (typeof window.say === 'function' && msg) { try { window.say(msg); } catch (_) {} }
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      if (document.hasFocus() && !document.hidden) document.body?.classList.remove('gl-privacy-masked');
    }, 1800);
  }

  // 6. Block right-click context menu & drag-copy outside form inputs
  document.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault();
  }, true);

  document.addEventListener('dragstart', function (e) {
    if (e.target && e.target.closest('input, textarea')) return;
    e.preventDefault();
  }, true);

  // 7. Block PrintScreen, DevTools, View Source & Save Page shortcuts + alert owner
  document.addEventListener('keydown', function (e) {
    const k = String(e.key || '').toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (k === 'printscreen' || e.keyCode === 44) {
      e.preventDefault();
      flashShield('Screenshots are restricted on Goldleaf ERP.', 'Screenshot Attempt');
      return;
    }
    if (k === 'f12') {
      e.preventDefault();
      flashShield('Developer inspection is restricted on Goldleaf ERP.', 'DevTools Shortcut (F12)');
      return;
    }
    if (ctrl && e.shiftKey && ['i', 'j', 'c', 's'].includes(k)) {
      e.preventDefault();
      flashShield(k === 's' ? 'Screen capture shortcut is disabled.' : 'Developer inspection is restricted.', k === 's' ? 'Screen Capture Shortcut' : 'DevTools Shortcut');
      return;
    }
    if (ctrl && ['u', 's'].includes(k)) {
      e.preventDefault();
      flashShield(k === 'u' ? 'View Source is disabled on Goldleaf ERP.' : 'Saving page source is disabled on Goldleaf ERP.', k === 'u' ? 'View Source Attempt' : 'Save Page Attempt');
      return;
    }
  }, true);

  document.addEventListener('keyup', function (e) {
    if (String(e.key || '').toLowerCase() === 'printscreen' || e.keyCode === 44) {
      flashShield('Screenshots are restricted on Goldleaf ERP.', 'Screenshot Attempt');
    }
  }, true);

  // 8. Privacy-blur when tab is hidden (prevents background tab capture / snipping switch)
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
