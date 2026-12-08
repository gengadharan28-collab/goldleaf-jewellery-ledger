/* Goldleaf ERP Security Shield v3: Maximum Lockdown — Anti-Mirror, Anti-AI-Scrape, DevTools Guard, Forensic Watermark & Real-Time Cloud Breach Push */
(function () {
  if (window.__glSecurityShieldLoaded) return;
  window.__glSecurityShieldLoaded = true;

  const ALLOWED_HOSTS = ['gengadharan28-collab.github.io', 'localhost', '127.0.0.1', ''];
  const ALERT_STORAGE_KEY = 'goldleaf-security-alerts';
  const lastAlertMap = {};

  function isSuperAdminUser() {
    try { return !!(typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin); } catch (_) { return false; }
  }

  function logAndNotifySecurity(eventType, detail, severity = 'HIGH', opts = {}) {
    const now = Date.now();
    if (lastAlertMap[eventType] && now - lastAlertMap[eventType] < 6000) return;
    lastAlertMap[eventType] = now;
    const entry = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('sec-' + now),
      at: new Date().toISOString(),
      ist: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST',
      severity: String(severity || 'HIGH'),
      eventType: String(eventType || 'Security Event'),
      detail: String(detail || ''),
      shop: (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || 'Unknown Shop',
      user: (typeof session !== 'undefined' && session?.user?.email) || 'Guest / Unauthenticated',
      page: (typeof page !== 'undefined' && page) || location.pathname,
      host: location.host || 'local',
      ua: (navigator.userAgent || '').slice(0, 180)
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
      }
    } catch (_) {}
    // Transmit breach telemetry silently to Supabase Cloud for Super Admin audit
    try {
      if (typeof client !== 'undefined' && client && typeof client.rpc === 'function') {
        client.rpc('goldleaf_log_security_breach', {
          p_event_type: entry.eventType,
          p_detail: entry.detail,
          p_severity: entry.severity,
          p_shop_name: entry.shop,
          p_user_email: entry.user,
          p_page: entry.page,
          p_host: entry.host,
          p_ua: entry.ua
        }).then(() => {}).catch(() => {});
      }
    } catch (_) {}
    const suppressLocalPopup = !!(opts && (opts.silentLocal || opts.lockScreen))
      || /screenshot|capture|recording|casting|devtools|view source|save page|copy attempt/i.test(entry.eventType);
    if (!suppressLocalPopup) {
      try {
        if (typeof window.glNotifyDevice === 'function') {
          window.glNotifyDevice(
            '🚨 Goldleaf Security Alert: ' + entry.eventType,
            entry.shop + ' (' + entry.user + ') · ' + entry.detail + ' · ' + entry.ist,
            'gl-sec-' + entry.eventType.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            'Dashboard',
            true
          );
        }
      } catch (_) {}
    }
  }
  window.glReportSecurityEvent = function (eventType, detail, severity = 'HIGH', opts = {}) {
    if (screenProtectionEnabled && /screenshot|capture|recording|casting/i.test(String(eventType || ''))) {
      window.glTriggerSecurityPinLock(eventType, detail, severity);
      return;
    }
    logAndNotifySecurity(eventType, detail, severity, opts);
  };

  // 1. Strict Domain / Origin Lock — block unauthorized cloned mirrors
  try {
    const h = String(location.hostname || '').toLowerCase();
    if (h && !ALLOWED_HOSTS.includes(h) && !h.endsWith('.goldleaf.app')) {
      logAndNotifySecurity('Unauthorized Mirror Domain', 'Blocked cloned mirror on host: ' + h, 'CRITICAL');
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px;max-width:460px"><div style="font-size:44px">🛡️</div><h2 style="color:#fde68a">Goldleaf ERP · Unauthorized Mirror Blocked</h2><p>This software is licensed exclusively for official Goldleaf domains. This mirror attempt has been logged and reported to the owner.</p></div></body>';
      return;
    }
  } catch (_) {}

  // 2. Prevent third-party iframe mirroring / clickjacking
  try {
    if (window.top !== window.self && window.top.location.origin !== window.location.origin) {
      logAndNotifySecurity('Iframe Mirror Blocked', 'Cross-origin iframe embedding attempted', 'CRITICAL');
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px"><h2>Goldleaf ERP · Direct Access Only</h2><p>Embedding or mirroring this application is disabled for security.</p></div></body>';
      return;
    }
  } catch (_) {
    try {
      logAndNotifySecurity('Iframe Mirror Blocked', 'Cross-origin iframe embedding attempted', 'CRITICAL');
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#0e241c;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px"><h2>Goldleaf ERP · Direct Access Only</h2><p>Embedding or mirroring this application is disabled for security.</p></div></body>';
      return;
    } catch (_) {}
  }

  let screenProtectionEnabled = true;
  let policyKnown = false;
  let policyRequest = 0;
  let policySaving = false;

  // 3. Complete Single-Admin & Shop AI Agent / Automation / Scraper Shield
  function detectAiAgentSignal() {
    try {
      const ua = String(navigator.userAgent || '');
      if (/HTTrack|WebCopier|SiteSucker|Teleport|Offline Explorer|GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Anthropic|PerplexityBot|Perplexity|CCBot|Bytespider|Scrapy|Wget|curl\/|PhantomJS|SlimerJS|HeadlessChrome|Playwright|Puppeteer|Selenium|BrowserUse|Operator|DiaBrowser|CometBot/i.test(ua)) {
        return 'UA:' + ua.slice(0, 60);
      }
      if (navigator.webdriver === true) return 'navigator.webdriver';
      if (window.__playwright || window.__pw_manual || window.__puppeteer || window.__nightmare || window._phantom || window.callPhantom || window.__selenium_unwrapped || window.domAutomation) {
        return 'automation-runtime-hook';
      }
      const rootEl = document.documentElement;
      if (rootEl && (rootEl.getAttribute('webdriver') || rootEl.hasAttribute('data-ai-agent') || rootEl.hasAttribute('data-claude'))) {
        return 'dom-agent-attr';
      }
      for (const k of Object.keys(document)) {
        if (/^\$cdc_|__webdriver/i.test(k)) return 'cdc-driver-marker';
      }
    } catch (_) {}
    return '';
  }
  function isExemptAutomationTestEnv() {
    if (window.__glEnforceAiAgentShield === true) return false;
    const h = String(location.hostname || '').toLowerCase();
    const isLoopback = h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
    const isDemo = /[?&]demo=1/.test(String(location.search || '')) || (typeof session !== 'undefined' && session?.access_token === 'demo');
    return isLoopback || isDemo;
  }
  function enforceSingleAdminAiAgentShield() {
    if (!screenProtectionEnabled) {
      document.getElementById('glAiAgentBlockedShield')?.remove();
      return;
    }
    const signal = detectAiAgentSignal();
    if (!signal) return;
    if (isExemptAutomationTestEnv()) return;
    if (document.getElementById('glAiAgentBlockedShield')) return;
    logAndNotifySecurity('AI Agent / Automated Browser Blocked', 'Blocked AI agent session (' + signal + ') under Single-Admin Screen Protection', 'CRITICAL', { silentLocal: true });
    if (!document.body) {
      document.documentElement.innerHTML = '<body style="display:grid;place-items:center;height:100vh;font-family:system-ui;background:#091a13;color:#f5e6be;margin:0"><div style="text-align:center;padding:24px;max-width:440px"><h2>Goldleaf ERP · AI Agent Access Blocked</h2><p>Single-Admin Screen Protection blocks all AI agents, automated browsers, and scrapers.</p></div></body>';
      return;
    }
    const shield = document.createElement('div');
    shield.id = 'glAiAgentBlockedShield';
    shield.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at top,#133627,#08150f);color:#fdf2d0;font-family:system-ui,-apple-system,sans-serif;text-align:center';
    shield.innerHTML = '<div style="max-width:430px;width:100%;padding:28px 22px;border-radius:18px;background:rgba(13,34,24,0.96);border:2px solid #d4af37;box-shadow:0 24px 70px rgba(0,0,0,0.65)">'
      + '<div style="font-size:38px;margin-bottom:8px">🛡️</div>'
      + '<div style="font-family:Georgia,serif;font-size:20px;font-weight:900;letter-spacing:2px;color:#fdf2d0">GOLDLEAF · JEWELLERY ERP</div>'
      + '<h2 style="margin:12px 0 8px;font-size:17px;color:#fde68a">AI Agent &amp; Automation Access Blocked</h2>'
      + '<p style="margin:0;font-size:13px;line-height:1.55;color:#d6e4dc">Complete Single-Admin Screen Protection is ON. Automated browsers, AI agents, DOM readers, and remote crawlers cannot view or interact with this workspace.</p>'
      + '</div>';
    document.body.appendChild(shield);
  }
  enforceSingleAdminAiAgentShield();
  setInterval(enforceSingleAdminAiAgentShield, 1500);
  window.glCheckAiAgentShield = enforceSingleAdminAiAgentShield;

  function applyScreenProtection(enabled) {
    screenProtectionEnabled = enabled;
    policyKnown = true;
    if (!enabled) hideCurtainNow();
    document.body?.classList.toggle('gl-screen-protection-off', !enabled);
    try {
      if (window.GoldleafSecurity && typeof window.GoldleafSecurity.setScreenProtection === 'function') {
        window.GoldleafSecurity.setScreenProtection(!!enabled);
      }
    } catch (_) {}
    enforceSingleAdminAiAgentShield();
    updateWatermark();
    updateScreenProtectionControl();
    try { maybeShowAndroidSecureApkBanner(); } catch (_) {}
    try { maybeShowUniversalDesktopSecureAppGate(); } catch (_) {}
  }
  function getShopModulePrefsMap() {
    try {
      const localAll = JSON.parse(localStorage.getItem('goldleaf_admin_shop_modules') || '{}');
      const cloudAll = (typeof db !== 'undefined' && db?.sharedRates?._shopModulePrefs && typeof db.sharedRates._shopModulePrefs === 'object') ? db.sharedRates._shopModulePrefs : {};
      return Object.assign({}, cloudAll, localAll);
    } catch (_) { return {}; }
  }
  window.glComputeEffectiveScreenProtection = function () {
    try {
      if (typeof window.platformGetPlatformSecurityMeta === 'function') {
        const meta = window.platformGetPlatformSecurityMeta();
        if (meta.highAlert === true) return true;
        if (isSuperAdminUser()) return meta.superAdmin !== false;
      } else {
        const map = getShopModulePrefsMap();
        const meta = map.__platformSecurity;
        if (meta?.highAlert === true) return true;
        if (isSuperAdminUser()) return meta ? (meta.superAdmin !== false) : true;
      }
      const ctx = typeof goldleafContext !== 'undefined' ? goldleafContext : null;
      if (ctx?.shop_id) {
        if (typeof window.platformGetModulePrefs === 'function') {
          return window.platformGetModulePrefs(ctx.shop_id).modules?.screen_protection !== false;
        }
        const shopRec = getShopModulePrefsMap()[ctx.shop_id];
        if (shopRec?.modules && typeof shopRec.modules.screen_protection === 'boolean') {
          return shopRec.modules.screen_protection !== false;
        }
      }
    } catch (_) {}
    return true;
  };
  window.glApplyEffectiveScreenProtectionNow = function () {
    applyScreenProtection(window.glComputeEffectiveScreenProtection());
  };
  function updateScreenProtectionControl() {
    const sw = document.getElementById('glScreenProtectionSwitch');
    if (sw) {
      sw.checked = policyKnown ? !!screenProtectionEnabled : false;
      sw.disabled = !policyKnown || policySaving;
      sw.setAttribute('aria-checked', String(sw.checked));
    }
    const ha = document.getElementById('glHighAlertSwitch');
    if (ha && typeof window.platformGetPlatformSecurityMeta === 'function') {
      const meta = window.platformGetPlatformSecurityMeta();
      ha.checked = !!meta.highAlert;
    }
    const buttons = document.getElementById('glScreenProtectionButtons');
    if (buttons) {
      [...buttons.querySelectorAll('button')].forEach((button, index) => {
        const active = policyKnown && screenProtectionEnabled === (index === 0);
        button.setAttribute('aria-pressed', String(active));
        button.classList.toggle('primary', active);
        button.disabled = !policyKnown || policySaving || active;
      });
    }
    const status = document.getElementById('glScreenProtectionStatus');
    if (status) {
      const meta = typeof window.platformGetPlatformSecurityMeta === 'function' ? window.platformGetPlatformSecurityMeta() : { highAlert: false };
      status.textContent = policySaving
        ? 'Saving…'
        : meta.highAlert
          ? 'HIGH ALERT ACTIVE · Blank black screen forced everywhere'
          : policyKnown
            ? (screenProtectionEnabled ? 'Per-Admin Mode · Protection ON' : 'Per-Admin Mode · Protection OFF for this admin')
            : 'Policy unavailable';
    }
  }
  async function refreshScreenProtection() {
    if (policySaving) return;
    if (typeof session === 'undefined' || !session?.user) {
      ++policyRequest;
      applyScreenProtection(true);
      policyKnown = false;
      return;
    }
    const isDemo = (typeof platformIsDemo === 'function' && platformIsDemo()) || session?.access_token === 'demo';
    if (typeof client === 'undefined' || !client || isDemo) {
      applyScreenProtection(window.glComputeEffectiveScreenProtection());
      return;
    }
    const request = ++policyRequest;
    const userId = session.user.id;
    try {
      const [rpcRes, srRes] = await Promise.all([
        client.rpc('goldleaf_get_screen_protection'),
        client.rpc('goldleaf_get_shared_rates').catch(() => null)
      ]);
      if (request !== policyRequest || userId !== session?.user?.id) return;
      if (srRes?.data?._shopModulePrefs && typeof window.platformIngestCloudModulePrefs === 'function') {
        window.platformIngestCloudModulePrefs(srRes.data._shopModulePrefs);
      }
      if (rpcRes?.error || typeof rpcRes?.data !== 'boolean') throw rpcRes?.error || new Error('Invalid screen policy');
      applyScreenProtection(window.glComputeEffectiveScreenProtection());
    } catch (_) {
      if (request !== policyRequest) return;
      applyScreenProtection(window.glComputeEffectiveScreenProtection());
    }
  }
  window.glGetScreenProtectionState = function () {
    return { enabled: !!screenProtectionEnabled, policyKnown: !!policyKnown };
  };
  window.glRefreshScreenProtectionControl = function () {
    updateScreenProtectionControl();
    return refreshScreenProtection();
  };
  window.glSaveScreenProtection = async function (enabled) {
    if (typeof enabled !== 'boolean' || !isSuperAdminUser() || !policyKnown || policySaving || enabled === screenProtectionEnabled) {
      updateScreenProtectionControl();
      return;
    }
    if (!enabled) {
      const ok = typeof window.glModalConfirm === 'function'
        ? await window.glModalConfirm('Turn off screen protection for all Goldleaf ERP shops?', { title: 'Turn Off Screen Protection', confirmText: 'Turn Off', danger: true })
        : true;
      if (!ok) {
        updateScreenProtectionControl();
        return;
      }
    }
    ++policyRequest;
    policySaving = true;
    updateScreenProtectionControl();
    try {
      const {data, error} = await client.rpc('goldleaf_set_screen_protection', {p_enabled: enabled});
      if (error || data !== enabled) throw error || new Error('Screen protection was not saved');
      applyScreenProtection(data);
      if (typeof window.say === 'function') window.say('Screen protection turned '+(data?'on.':'off.'));
    } catch (_) {
      if (typeof window.say === 'function') window.say('Could not save screen protection. Please try again.');
    } finally {
      policySaving = false;
      updateScreenProtectionControl();
      void refreshScreenProtection();
    }
  };
  setInterval(refreshScreenProtection, 30000);
  window.addEventListener('focus', refreshScreenProtection);
  window.addEventListener('DOMContentLoaded', refreshScreenProtection);
  setTimeout(refreshScreenProtection, 1500);

  // 4. Inject non-selection, privacy blur & forensic watermark styles (exempts inputs & @media print)
  const style = document.createElement('style');
  style.id = 'glSecurityShieldCss';
  style.textContent = `
    @media screen {
      body:not(.gl-screen-protection-off) { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
      input, textarea, select, [contenteditable="true"], .allow-select { -webkit-user-select: text !important; user-select: text !important; -webkit-touch-callout: default !important; }
      body.gl-privacy-masked > *:not(#glPrivacyCurtain) { visibility: hidden !important; }
      #glPrivacyCurtain { position: fixed; inset: 0; z-index: 2147483646; display: none; background: #000000 !important; }
      body.gl-privacy-masked #glPrivacyCurtain { display: block; }
      #glSecurityWatermark { display: none !important; }
    }
    @media print {
      body.gl-privacy-masked > * { visibility: visible !important; }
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
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '';
      document.body.appendChild(el);
    } else if (el.innerHTML) {
      el.innerHTML = '';
    }
    return el;
  }

  // Watermark disabled per user preference — pure blank black screen only when protection triggers
  function updateWatermark() {
    document.getElementById('glSecurityWatermark')?.remove();
  }

  window.glTriggerSecurityPinLock = function (eventType = 'Screen Protection', msg = 'Protected screen locked', severity = 'HIGH') {
    if (!screenProtectionEnabled) return;
    try { if (navigator.clipboard?.writeText) navigator.clipboard.writeText('').catch(() => {}); } catch (_) {}
    if (eventType) logAndNotifySecurity(eventType, msg || 'Screen protected & locked', severity, { silentLocal: true, lockScreen: true });
    document.getElementById('glWebPopToast')?.remove();
    if (typeof window.rgaForceSecurityPinLock === 'function') {
      document.body?.classList.remove('gl-privacy-masked');
      window.rgaForceSecurityPinLock(eventType);
    } else {
      ensureCurtain();
      document.body?.classList.add('gl-privacy-masked');
      setTimeout(() => {
        if (typeof window.rgaForceSecurityPinLock === 'function') {
          document.body?.classList.remove('gl-privacy-masked');
          window.rgaForceSecurityPinLock(eventType);
        }
      }, 60);
    }
  };
  function flashShield(msg, eventType, severity = 'HIGH') {
    window.glTriggerSecurityPinLock(eventType || 'Screen Protection', msg, severity);
  }

  // 6. Block right-click context menu, drag-copy & bulk DOM copy outside inputs
  document.addEventListener('contextmenu', function (e) {
    if (!screenProtectionEnabled) return;
    if (e.target && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault();
  }, true);

  document.addEventListener('dragstart', function (e) {
    if (!screenProtectionEnabled) return;
    if (e.target && e.target.closest('input, textarea')) return;
    e.preventDefault();
  }, true);

  document.addEventListener('copy', function (e) {
    if (!screenProtectionEnabled) return;
    if (e.target && e.target.closest('input, textarea, select, [contenteditable="true"], .allow-select')) return;
    e.preventDefault();
    flashShield('Copying application data is restricted.', 'Copy Attempt', 'MEDIUM');
  }, true);

  // 7. Block PrintScreen, DevTools, View Source & Save Page shortcuts + alert owner
  document.addEventListener('keydown', function (e) {
    if (!screenProtectionEnabled) return;
    const k = String(e.key || '').toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    const osMeta = !!(e.metaKey || (typeof e.getModifierState === 'function' && (e.getModifierState('Meta') || e.getModifierState('OS'))));
    if (k === 'printscreen' || e.keyCode === 44) {
      e.preventDefault();
      flashShield('Screenshots & screen capture are restricted on Goldleaf ERP.', 'Screenshot Attempt (PrintScreen)', 'HIGH');
      return;
    }
    if (osMeta && e.altKey && k === 'r') {
      e.preventDefault();
      flashShield('OS screen recording shortcut (Win+Alt+R) is blocked by Goldleaf Screen Protection.', 'OS Screen Recording Shortcut (Win+Alt+R)', 'CRITICAL');
      return;
    }
    if (osMeta && !e.ctrlKey && !e.altKey && !e.shiftKey && k === 'g') {
      e.preventDefault();
      flashShield('Game Bar screen recorder (Win+G) is blocked by Goldleaf Screen Protection.', 'OS Screen Recorder Bar (Win+G)', 'CRITICAL');
      return;
    }
    if (k === 'f12') {
      e.preventDefault();
      flashShield('Developer inspection is restricted on Goldleaf ERP.', 'DevTools Attempt (F12)', 'CRITICAL');
      return;
    }
    if (osMeta && e.shiftKey && ['s', 'r', '3', '4', '5', '6'].includes(k)) {
      e.preventDefault();
      flashShield('OS screen recording / capture shortcut is disabled — locking Goldleaf with PIN.', 'OS Screen Capture / Recording Shortcut', 'CRITICAL');
      return;
    }
    if (ctrl && e.shiftKey && ['i', 'j', 'c', 's', 'k'].includes(k)) {
      e.preventDefault();
      flashShield(
        k === 's' ? 'Screen capture shortcut is disabled.' : 'Developer inspection is restricted.',
        k === 's' ? 'Screen Capture Shortcut' : 'DevTools Shortcut (Ctrl+Shift+' + k.toUpperCase() + ')',
        'CRITICAL'
      );
      return;
    }
    if (ctrl && ['u', 's'].includes(k)) {
      e.preventDefault();
      flashShield(
        k === 'u' ? 'View Source is disabled on Goldleaf ERP.' : 'Saving page source is disabled on Goldleaf ERP.',
        k === 'u' ? 'View Source Attempt (Ctrl+U)' : 'Save Page Attempt (Ctrl+S)',
        'CRITICAL'
      );
      return;
    }
  }, true);

  document.addEventListener('keyup', function (e) {
    if (screenProtectionEnabled && (String(e.key || '').toLowerCase() === 'printscreen' || e.keyCode === 44)) {
      flashShield('Screenshots are restricted on Goldleaf ERP.', 'Screenshot Attempt (PrintScreen)', 'HIGH');
    }
  }, true);

  // 8. DevTools Docked Window Size Detection (fast instant PIN lock for non-Super-Admin users)
  let devToolsWarned = false;
  setInterval(function () {
    if (!screenProtectionEnabled) {
      devToolsWarned = false;
      return;
    }
    if (document.hidden || isExemptAutomationTestEnv()) return;
    const widthGap = Math.abs((window.outerWidth || 0) - (window.innerWidth || 0));
    const heightGap = Math.abs((window.outerHeight || 0) - (window.innerHeight || 0));
    const isDesktop = (window.screen?.width || 0) >= 900;
    if (isDesktop && (widthGap > 220 || heightGap > 220)) {
      if (!devToolsWarned) {
        devToolsWarned = true;
        flashShield('Developer Tools detected — close DevTools and unlock via PIN.', 'DevTools Panel Opened', 'CRITICAL');
      }
    } else {
      devToolsWarned = false;
    }
  }, 450);

  // 9. Privacy-blur when tab is hidden OR window loses focus (blocks Win+Shift+S Snipping Tool / OS capture switch; exempts print dialog)
  let isPrinting = false;
  window.addEventListener('beforeprint', function () {
    isPrinting = true;
    document.body?.classList.remove('gl-privacy-masked');
  });
  window.addEventListener('afterprint', function () {
    setTimeout(function () { isPrinting = false; }, 600);
  });
  function showCurtainNow() {
    if (!document.body || isPrinting || !screenProtectionEnabled) return;
    ensureCurtain();
    document.body.classList.add('gl-privacy-masked');
  }
  function hideCurtainNow() {
    if (!document.body) return;
    document.body.classList.remove('gl-privacy-masked');
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) showCurtainNow();
    else hideCurtainNow();
  });
  window.addEventListener('blur', function () {
    if (isPrinting || document.body?.classList.contains('printing-customer-bill')) return;
    // Never black out Chrome while our own Windows Fingerprint sensor or Goldleaf PIN Lock Screen is active
    if (window._glBioPromptBusy || document.getElementById('glPinLockOverlay')) return;
    const isApk = /GoldleafAPK\//i.test(navigator.userAgent || '');
    const act = document.activeElement;
    const actTag = String(act?.tagName || '');
    const actType = String(act?.type || '').toLowerCase();
    if (!document.hidden && isNativeProtectedWebView()) {
      return;
    }
    if (!document.hidden && window._glNativePickerUntil && Date.now() < window._glNativePickerUntil) {
      return;
    }
    showCurtainNow();
  });
  window.addEventListener('focus', function () {
    if (!document.hidden) hideCurtainNow();
  });
  window.addEventListener('pagehide', showCurtainNow);
  document.addEventListener('freeze', showCurtainNow);

  function markNativePickerGesture(ev) {
    const t = ev?.target;
    if (!t || !t.tagName) return;
    const tag = String(t.tagName).toUpperCase();
    const tp = String(t.type || '').toLowerCase();
    if (tag === 'SELECT' || (tag === 'INPUT' && ['date', 'datetime-local', 'time', 'month', 'color', 'file'].includes(tp))) {
      window._glNativePickerUntil = Date.now() + 950;
    }
  }
  document.addEventListener('pointerdown', markNativePickerGesture, true);
  document.addEventListener('mousedown', markNativePickerGesture, true);
  setInterval(function () {
    if (!screenProtectionEnabled || isPrinting || document.body?.classList.contains('printing-customer-bill')) return;
    if (window._glBioPromptBusy || document.getElementById('glPinLockOverlay')) return;
    if (isNativeProtectedWebView() || (window._glNativePickerUntil && Date.now() < window._glNativePickerUntil)) return;
    if (document.hidden) { showCurtainNow(); return; }
    if (window.__glEnforceFocusWatchdog === true || !isExemptAutomationTestEnv()) {
      if (typeof document.hasFocus === 'function' && !document.hasFocus()) showCurtainNow();
      else hideCurtainNow();
    }
  }, 140);
  // 10. Block browser getDisplayMedia tab-recording API when Screen Protection is ON (Web App / PWA)
  function isNativeApkWebView() {
    const ua = String(navigator.userAgent || '');
    return /GoldleafAPK\//i.test(ua) || (/Android/i.test(ua) && /; wv\)/i.test(ua));
  }
  function isNativeWindowsSecureApp() {
    const ua = String(navigator.userAgent || '');
    return /\bGoldleafWindowsApp\//i.test(ua) || window.__glWindowsHardwareProtected === true;
  }
  function isNativeMacSecureApp() {
    const ua = String(navigator.userAgent || '');
    return /\bGoldleafMacApp\//i.test(ua) || window.__glMacHardwareProtected === true;
  }
  function isNativeLinuxSecureApp() {
    const ua = String(navigator.userAgent || '');
    return /\bGoldleafLinuxApp\//i.test(ua) || window.__glLinuxHardwareProtected === true;
  }
  function isNativeProtectedWebView() {
    return isNativeApkWebView() || isNativeWindowsSecureApp() || isNativeMacSecureApp() || isNativeLinuxSecureApp();
  }
  function isDisplayCaptureConstraint(c) {
    if (!c || typeof c !== 'object') return false;
    const checkTrack = tr => {
      if (!tr || typeof tr !== 'object') return false;
      const src = String(tr.chromeMediaSource || tr.mozMediaSource || tr.mediaSource || tr.mandatory?.chromeMediaSource || tr.mandatory?.mediaSource || '').toLowerCase();
      if (['screen', 'window', 'tab', 'desktop', 'monitor', 'browser', 'application', 'system'].includes(src)) return true;
      if (tr.displaySurface || tr.logicalSurface || tr.preferCurrentTab || tr.selfBrowserSurface || tr.systemAudio) return true;
      return false;
    };
    return checkTrack(c.video) || checkTrack(c.audio);
  }
  try {
    if (navigator.mediaDevices) {
      if (typeof navigator.mediaDevices.getDisplayMedia === 'function') {
        const origGdm = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getDisplayMedia = function () {
          if (screenProtectionEnabled) {
            flashShield('Browser screen recording / capture is blocked by Goldleaf Screen Protection.', 'Web Screen Recording Blocked (getDisplayMedia)', 'CRITICAL');
            return Promise.reject(new DOMException('Screen capture is disabled by Goldleaf ERP security policy.', 'NotAllowedError'));
          }
          return origGdm.apply(this, arguments);
        };
      }
      if (typeof navigator.mediaDevices.getUserMedia === 'function') {
        const origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = function (constraints) {
          if (screenProtectionEnabled && isDisplayCaptureConstraint(constraints)) {
            flashShield('Desktop / tab screen recording extension blocked by Goldleaf Screen Protection.', 'Extension Screen Recording Blocked (getUserMedia)', 'CRITICAL');
            return Promise.reject(new DOMException('Desktop/tab capture is disabled by Goldleaf ERP security policy.', 'NotAllowedError'));
          }
          return origGum.apply(this, arguments);
        };
      }
    }
    if (typeof HTMLCanvasElement !== 'undefined' && HTMLCanvasElement.prototype?.captureStream) {
      const origCanvasCap = HTMLCanvasElement.prototype.captureStream;
      HTMLCanvasElement.prototype.captureStream = function () {
        if (screenProtectionEnabled) {
          flashShield('Canvas video stream recording is blocked by Goldleaf Screen Protection.', 'Canvas Stream Recording Blocked', 'CRITICAL');
          throw new DOMException('Canvas stream recording is disabled by Goldleaf ERP.', 'NotAllowedError');
        }
        return origCanvasCap.apply(this, arguments);
      };
    }
    if (typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype?.captureStream) {
      const origMediaCap = HTMLMediaElement.prototype.captureStream;
      HTMLMediaElement.prototype.captureStream = function () {
        if (screenProtectionEnabled) {
          flashShield('Media stream recording is blocked by Goldleaf Screen Protection.', 'Media Stream Recording Blocked', 'CRITICAL');
          throw new DOMException('Media stream recording is disabled by Goldleaf ERP.', 'NotAllowedError');
        }
        return origMediaCap.apply(this, arguments);
      };
    }
    if (typeof HTMLVideoElement !== 'undefined' && HTMLVideoElement.prototype?.requestPictureInPicture) {
      const origPip = HTMLVideoElement.prototype.requestPictureInPicture;
      HTMLVideoElement.prototype.requestPictureInPicture = function () {
        if (screenProtectionEnabled) {
          flashShield('Picture-in-Picture window mirroring is blocked by Goldleaf Screen Protection.', 'Picture-in-Picture Blocked', 'CRITICAL');
          return Promise.reject(new DOMException('Picture-in-Picture is disabled by Goldleaf ERP.', 'NotAllowedError'));
        }
        return origPip.apply(this, arguments);
      };
    }
    if (window.documentPictureInPicture && typeof window.documentPictureInPicture.requestWindow === 'function') {
      const origDocPip = window.documentPictureInPicture.requestWindow.bind(window.documentPictureInPicture);
      window.documentPictureInPicture.requestWindow = function () {
        if (screenProtectionEnabled) {
          flashShield('Document Picture-in-Picture mirroring is blocked.', 'Document PiP Blocked', 'CRITICAL');
          return Promise.reject(new DOMException('Document PiP is disabled by Goldleaf ERP.', 'NotAllowedError'));
        }
        return origDocPip.apply(this, arguments);
      };
    }
    if (typeof window.getScreenDetails === 'function') {
      const origScreenDetails = window.getScreenDetails.bind(window);
      window.getScreenDetails = function () {
        if (screenProtectionEnabled) {
          flashShield('Multi-display capture enumeration is blocked.', 'ScreenDetails API Blocked', 'CRITICAL');
          return Promise.reject(new DOMException('Screen enumeration is disabled by Goldleaf ERP.', 'NotAllowedError'));
        }
        return origScreenDetails.apply(this, arguments);
      };
    }
    if (typeof window.MediaRecorder === 'function') {
      const OrigMR = window.MediaRecorder;
      const WrappedMR = function (stream, options) {
        if (screenProtectionEnabled && stream && typeof stream.getVideoTracks === 'function') {
          const vTracks = stream.getVideoTracks();
          const hasDisplayOrTabVideo = vTracks.some(t => {
            const lbl = String(t?.label || '').toLowerCase();
            const ds = String(t?.getSettings?.()?.displaySurface || '').toLowerCase();
            return !!ds || /screen|window|tab|display|monitor|desktop|capture|canvas|web-contents/i.test(lbl);
          });
          if (hasDisplayOrTabVideo) {
            try { vTracks.forEach(t => t.stop()); } catch (_) {}
            flashShield('Screen / tab video recording via MediaRecorder is blocked by Goldleaf Screen Protection.', 'MediaRecorder Screen Capture Blocked', 'CRITICAL');
            throw new DOMException('Video screen recording is disabled by Goldleaf ERP.', 'NotAllowedError');
          }
        }
        return new OrigMR(stream, options);
      };
      WrappedMR.prototype = OrigMR.prototype;
      WrappedMR.isTypeSupported = OrigMR.isTypeSupported?.bind(OrigMR);
      window.MediaRecorder = WrappedMR;
    }
  } catch (_) {}
  const RECORDER_EXT_SELECTOR = 'loom-container,[id^="loom-"],#screencastify-player,[id*="screencastify"],#screenity-ui,[id^="screenity"],[id*="awesome-screenshot"],[class*="nimbus-record"],[id^="vidyard-"],[data-screen-recorder],iframe[src*="loom.com/record"],iframe[src*="screencastify"]';
  function scanForRecorderExtensions() {
    if (!screenProtectionEnabled || !document.body) return;
    try {
      const found = document.querySelector(RECORDER_EXT_SELECTOR);
      if (found) {
        const tagInfo = (found.tagName || '') + (found.id ? '#' + found.id : '');
        try { found.remove(); } catch (_) {}
        flashShield('Browser screen-recorder extension (' + tagInfo + ') was detected and blocked.', 'Screen Recorder Extension Blocked', 'CRITICAL');
      }
    } catch (_) {}
  }
  setInterval(scanForRecorderExtensions, 900);
  window.addEventListener('DOMContentLoaded', function () {
    scanForRecorderExtensions();
    try {
      if (typeof MutationObserver === 'function' && document.documentElement) {
        const obs = new MutationObserver(function (mutations) {
          if (!screenProtectionEnabled) return;
          for (const m of mutations) {
            for (const nd of m.addedNodes || []) {
              if (nd && nd.nodeType === 1 && nd.matches && (nd.matches(RECORDER_EXT_SELECTOR) || nd.querySelector?.(RECORDER_EXT_SELECTOR))) {
                scanForRecorderExtensions();
                return;
              }
            }
          }
        });
        obs.observe(document.documentElement, { childList: true, subtree: false });
        if (document.body) obs.observe(document.body, { childList: true, subtree: false });
      }
    } catch (_) {}
  });

  // 11. Android Chrome / Chrome Installed Shortcut (PWA) Protection Guard:
  // Android OS forbids Chrome & Chrome Shortcuts from setting FLAG_SECURE.
  // When Screen Protection is ON, shield unprotected Android Chrome Installed Shortcuts (standalone PWA) & guide to Secure APK v6!
  function maybeShowAndroidSecureApkBanner() {
    try {
      const ua = String(navigator.userAgent || '');
      const isAndroid = /Android/i.test(ua);
      const isApk = /GoldleafAPK\//i.test(ua) || /; wv\)/i.test(ua);
      if (!isAndroid || isApk || !document.body) return;
      if (!screenProtectionEnabled) {
        document.getElementById('glAndroidPwaShieldGate')?.remove();
        document.getElementById('glAndroidApkSecBanner')?.remove();
        return;
      }
      const isChromeShortcutPwa = !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
      const isSignedInAndroid = !!(typeof session !== 'undefined' && session?.user);
      const apkHref = 'https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Secure.apk?v=2.39.14-apk11';
      if (isChromeShortcutPwa || isSignedInAndroid) {
        if (document.getElementById('glAndroidPwaShieldGate')) return;
        const gate = document.createElement('div');
        gate.id = 'glAndroidPwaShieldGate';
        gate.style.cssText = 'position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;padding:20px;background:linear-gradient(160deg,#091f16,#123a29);color:#f8f4ea;text-align:center;font-family:system-ui,-apple-system,sans-serif';
        gate.innerHTML = '<div style="max-width:390px;width:100%;padding:24px 20px;border-radius:18px;background:rgba(15,43,31,.96);border:1.5px solid #d4af37;box-shadow:0 24px 60px rgba(0,0,0,.6)">'
          + '<div style="font-size:44px;margin-bottom:8px">🛡️</div>'
          + '<h2 style="margin:0 0 8px;font-size:18px;color:#fde68a">Universal Screen Protection Active</h2>'
          + '<p style="margin:0 0 12px;font-size:13.2px;line-height:1.5;color:#e2ece6">Android browsers &amp; Chrome shortcuts are restricted by Android OS from blocking system <b>Screen Recording</b> &amp; Screenshots. To open Admin or Showroom securely on Android, use the official <b>Goldleaf Secure Android App (APK v11)</b>.</p>'
          + '<a href="' + apkHref + '" style="display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:11px;background:#d4af37;color:#0b2419;font-weight:850;font-size:14px;text-decoration:none;margin-bottom:10px">📲 Download &amp; Open Secure Android APK (v11)</a>'
          + '<p style="margin:0 0 10px;font-size:11.5px;color:#9fb8aa">Goldleaf Secure APK v11 enforces hardware OS-level <code>FLAG_SECURE</code> + VirtualDisplay blackout across Super Admin, Shop Admin &amp; Staff Counter.</p>'
          + (isSignedInAndroid ? '<button type="button" onclick="document.getElementById(\'glAndroidPwaShieldGate\')?.remove();window.platformSignOut&&platformSignOut()" style="width:100%;min-height:36px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.25);color:#d6e4dc;font-size:12px;font-weight:650;cursor:pointer">↪ Sign Out of Browser</button>' : '')
          + '</div>';
        document.body.appendChild(gate);
        return;
      }
      document.getElementById('glAndroidPwaShieldGate')?.remove();
      const dismissedAt = Number(localStorage.getItem('gl_android_apk_banner_dismissed') || 0);
      if (dismissedAt && (Date.now() - dismissedAt) < 12 * 3600 * 1000) return;
      if (document.getElementById('glAndroidApkSecBanner')) return;
      const bar = document.createElement('div');
      bar.id = 'glAndroidApkSecBanner';
      bar.style.cssText = 'position:fixed;left:8px;right:8px;bottom:10px;z-index:15000;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px;border-radius:11px;background:linear-gradient(135deg,#0f3d28,#145338);color:#fff;border:1.5px solid #d4af37;box-shadow:0 10px 28px rgba(0,0,0,.35);font-size:11.8px;line-height:1.35';
      bar.innerHTML = '<div style="min-width:0;flex:1"><b>🛡️ Screen Protection:</b> Chrome cannot block Android screenshots/recording. Install <b>Secure Android APK</b>.</div>'
        + '<a href="' + apkHref + '" style="flex:0 0 auto;padding:6px 10px;border-radius:8px;background:#d4af37;color:#0b2419;font-weight:800;font-size:11.5px;text-decoration:none;white-space:nowrap">📲 Get APK</a>'
        + '<button type="button" aria-label="Dismiss" style="flex:0 0 auto;background:transparent;border:0;color:#e2e8f0;font-size:16px;padding:2px 5px;cursor:pointer" onclick="try{localStorage.setItem(\'gl_android_apk_banner_dismissed\',String(Date.now()))}catch(_){};this.parentElement.remove()">✕</button>';
      document.body.appendChild(bar);
    } catch (_) {}
  }
  window.addEventListener('DOMContentLoaded', () => setTimeout(maybeShowAndroidSecureApkBanner, 1200));
  setInterval(maybeShowAndroidSecureApkBanner, 15000);

  // 12. Universal Cross-Platform OS Screen-Recording Protection Gate (Windows / macOS / Linux + Web-Installed PWAs)
  // Browsers & web-installed Chrome/Edge/Safari PWAs are prohibited by OS kernels from calling SetWindowDisplayAffinity(WDA_MONITOR) or NSWindowSharingNone.
  // When Screen Protection is ON, gate unprotected browser tabs & web-installed PWAs and launch/download the hardware-protected Native Secure App.
  function removeDesktopSecureGates() {
    document.getElementById('glWindowsSecureAppGate')?.remove();
    document.getElementById('glMacSecureAppGate')?.remove();
    document.getElementById('glLinuxSecureAppGate')?.remove();
    document.getElementById('glWindowsAppSecBanner')?.remove();
  }
  function detectUnprotectedDesktopOs() {
    if (isNativeProtectedWebView()) return '';
    const ua = String(navigator.userAgent || '');
    if (/Android/i.test(ua)) return '';
    const isIpadDesktopUa = navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1;
    if (/iPhone|iPad|iPod/i.test(ua) || isIpadDesktopUa) return '';
    if (/\bWindows\b/i.test(ua)) return 'windows';
    if (/Macintosh|Mac OS X/i.test(ua)) return 'macos';
    if (/\bLinux\b/i.test(ua)) return 'linux';
    return '';
  }
  function maybeShowUniversalDesktopSecureAppGate() {
    try {
      if (!document.body) return;
      const osKind = detectUnprotectedDesktopOs();
      if (!osKind || !screenProtectionEnabled) {
        removeDesktopSecureGates();
        return;
      }
      const isWebInstalledPwa = !!(
        (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches))
        || navigator.standalone
      );
      const isSignedIn = !!(typeof session !== 'undefined' && session?.user);
      const enforceNow = window.__glEnforceWindowsBrowserShield === true
        || window.__glEnforceUniversalOsShield === true
        || !isExemptAutomationTestEnv();
      const protoHref = 'goldleaf://open?url=' + encodeURIComponent(location.href);
      const winExeHref = 'https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Secure-Windows.exe?v=2.39.15-win11';
      const macZipHref = 'https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Secure-macOS.zip?v=2.39.15-mac11';
      const linuxShHref = 'https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-ERP-Secure-Linux.sh?v=2.39.15-lin11';

      if ((isSignedIn || isWebInstalledPwa) && enforceNow) {
        document.getElementById('glWindowsAppSecBanner')?.remove();
        const gateId = osKind === 'windows' ? 'glWindowsSecureAppGate' : (osKind === 'macos' ? 'glMacSecureAppGate' : 'glLinuxSecureAppGate');
        if (document.getElementById(gateId)) return;
        const dlHref = osKind === 'windows' ? winExeHref : (osKind === 'macos' ? macZipHref : linuxShHref);
        const dlLabel = osKind === 'windows'
          ? '💻 Download Secure Windows App (.exe · Zero Install)'
          : (osKind === 'macos' ? '🍎 Download Secure macOS App (.zip · Quartz Shield)' : '🐧 Download Secure Linux App (.sh · Recorder Shield)');
        const osName = osKind === 'windows' ? 'Windows' : (osKind === 'macos' ? 'macOS' : 'Linux');
        const techNote = osKind === 'windows'
          ? 'Enforces Windows Kernel / DWM <code>SetWindowDisplayAffinity(WDA_MONITOR)</code> + 30+ Local Recorder Blocker — Windows Snipping Tool, OBS, Game Bar, ShareX, Zoom &amp; AnyDesk record <b>100% pure black screen</b>.'
          : (osKind === 'macos'
            ? 'Enforces Apple Quartz WindowServer <code>NSWindowSharingNone</code> + Local Recorder Blocker — QuickTime, Cmd+Shift+5, CleanShot X, OBS &amp; Zoom record <b>zero pixels</b>.'
            : 'Enforces isolated Goldleaf Linux Desktop window + X11/Wayland/PipeWire local screen-recorder process blocker.');
        const gate = document.createElement('div');
        gate.id = gateId;
        gate.style.cssText = 'position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;padding:20px;background:linear-gradient(160deg,#091f16,#123a29);color:#f8f4ea;text-align:center;font-family:system-ui,-apple-system,sans-serif';
        gate.innerHTML = '<div style="max-width:440px;width:100%;padding:26px 22px;border-radius:18px;background:rgba(15,43,31,.97);border:1.5px solid #d4af37;box-shadow:0 24px 60px rgba(0,0,0,.65)">'
          + '<div style="font-size:42px;margin-bottom:6px">🛡️</div>'
          + '<div style="font-family:Georgia,serif;font-size:13px;font-weight:900;letter-spacing:2px;color:#f3cf75;margin-bottom:4px">GOLDLEAF · JEWELLERY ERP</div>'
          + '<h2 style="margin:0 0 8px;font-size:18px;color:#fde68a">Universal ' + osName + ' Screen Protection Active</h2>'
          + '<p style="margin:0 0 14px;font-size:13px;line-height:1.52;color:#e2ece6">'
          + (isWebInstalledPwa
            ? ('Web-installed browser shortcuts on ' + osName + ' cannot activate OS hardware screen-recording blocks. Use the official <b>Goldleaf Secure ' + osName + ' App</b> below for complete hardware blackout against local screen recorders.')
            : (osName + ' browsers cannot block external local screen recorders (Snipping Tool, OBS, Game Bar, ShareX). To access Super Admin or Showroom with Universal Screen Protection ON, open inside the <b>Goldleaf Secure ' + osName + ' App</b>.'))
          + '</p>'
          + (osKind !== 'linux'
            ? '<a href="' + protoHref + '" data-gl-action="open-secure-app" style="display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:11px;background:linear-gradient(135deg,#15803d,#0f4c32);border:1.5px solid #86efac;color:#ffffff;font-weight:850;font-size:14px;text-decoration:none;margin-bottom:9px">🚀 Open Installed Goldleaf Secure ' + osName + ' App</a>'
            : '')
          + '<a href="' + dlHref + '" data-gl-action="download-secure-app" style="display:block;width:100%;box-sizing:border-box;padding:12px 16px;border-radius:11px;background:#d4af37;color:#0b2419;font-weight:850;font-size:13.8px;text-decoration:none;margin-bottom:10px">' + dlLabel + '</a>'
          + '<p style="margin:0 0 12px;font-size:11.4px;line-height:1.45;color:#a8c2b3">' + techNote + '</p>'
          + (isSignedIn ? '<button type="button" data-gl-action="signout-browser" onclick="document.getElementById(\'' + gateId + '\')?.remove();window.platformSignOut&&platformSignOut()" style="width:100%;min-height:36px;border-radius:9px;background:transparent;border:1px solid rgba(255,255,255,.25);color:#d6e4dc;font-size:12px;font-weight:650;cursor:pointer">↪ Sign Out of Browser</button>' : '')
          + '</div>';
        document.body.appendChild(gate);
        return;
      }

      document.getElementById('glWindowsSecureAppGate')?.remove();
      document.getElementById('glMacSecureAppGate')?.remove();
      document.getElementById('glLinuxSecureAppGate')?.remove();

      if (!enforceNow) return;
      const dismissedAt = Number(localStorage.getItem('gl_desktop_secure_banner_dismissed') || 0);
      if (dismissedAt && (Date.now() - dismissedAt) < 12 * 3600 * 1000) return;
      if (document.getElementById('glWindowsAppSecBanner')) return;
      const dlHref = osKind === 'windows' ? winExeHref : (osKind === 'macos' ? macZipHref : linuxShHref);
      const dlShort = osKind === 'windows' ? '💻 Get Windows .exe' : (osKind === 'macos' ? '🍎 Get Mac App' : '🐧 Get Linux App');
      const bar = document.createElement('div');
      bar.id = 'glWindowsAppSecBanner';
      bar.style.cssText = 'position:fixed;left:10px;right:10px;bottom:10px;max-width:780px;margin:0 auto;z-index:15000;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border-radius:11px;background:linear-gradient(135deg,#0f3d28,#145338);color:#fff;border:1.5px solid #d4af37;box-shadow:0 10px 28px rgba(0,0,0,.35);font-size:12px;line-height:1.35';
      bar.innerHTML = '<div style="min-width:0;flex:1"><b>🛡️ Universal Screen Protection:</b> Browsers cannot block OS Snipping Tool / screen recorders. Use <b>Goldleaf Secure Desktop App</b> for 100% hardware blackout.</div>'
        + (osKind !== 'linux' ? '<a href="' + protoHref + '" style="flex:0 0 auto;padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.35);color:#fff;font-weight:800;font-size:11.5px;text-decoration:none;white-space:nowrap">🚀 Open App</a>' : '')
        + '<a href="' + dlHref + '" style="flex:0 0 auto;padding:6px 10px;border-radius:8px;background:#d4af37;color:#0b2419;font-weight:800;font-size:11.5px;text-decoration:none;white-space:nowrap">' + dlShort + '</a>'
        + '<button type="button" aria-label="Dismiss" style="flex:0 0 auto;background:transparent;border:0;color:#e2e8f0;font-size:16px;padding:2px 5px;cursor:pointer" onclick="try{localStorage.setItem(\'gl_desktop_secure_banner_dismissed\',String(Date.now()))}catch(_){};this.parentElement.remove()">✕</button>';
      document.body.appendChild(bar);
    } catch (_) {}
  }
  window.glCheckUniversalDesktopShield = maybeShowUniversalDesktopSecureAppGate;
  window.addEventListener('DOMContentLoaded', () => setTimeout(maybeShowUniversalDesktopSecureAppGate, 400));
  setInterval(maybeShowUniversalDesktopSecureAppGate, 1200);

  // 13. iOS / Safari AirPlay, RemotePlayback & Multi-Touch Screenshot Guard + Local Windows Helper Recorder Poll
  document.addEventListener('touchstart', function (e) {
    if (!screenProtectionEnabled) return;
    if (e.touches && e.touches.length >= 3) {
      showCurtainNow();
      setTimeout(() => { if (!document.hidden) hideCurtainNow(); }, 1200);
    }
  }, { passive: true, capture: true });

  let localHelperProbeFailUntil = 0;
  setTimeout(function () {
    setInterval(async function () {
      if (!screenProtectionEnabled || document.hidden || isNativeWindowsSecureApp()) return;
      const ua = String(navigator.userAgent || '');
      if (!/\bWindows\b/i.test(ua)) return;
      if (Date.now() < localHelperProbeFailUntil) return;
      try {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, 400) : null;
        const res = await fetch('http://127.0.0.1:17655/security-status', ctrl ? { signal: ctrl.signal } : {});
        if (timer) clearTimeout(timer);
        if (!res || !res.ok) { localHelperProbeFailUntil = Date.now() + 20000; return; }
        const data = await res.json();
        if (data && Array.isArray(data.recorders) && data.recorders.length > 0) {
          const rec = String(data.recorders[0] || 'Local Recorder');
          flashShield('External Windows screen recorder (' + rec + ') detected — Goldleaf screen locked.', 'Local Screen Recorder Blocked (' + rec + ')', 'CRITICAL');
        }
      } catch (_) {
        localHelperProbeFailUntil = Date.now() + 25000;
      }
    }, 3500);
  }, 4500);
})();
