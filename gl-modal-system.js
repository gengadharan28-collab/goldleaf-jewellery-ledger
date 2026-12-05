// Universal Goldleaf Centered Modal System (v2.30.0)
// Replaces every native browser alert(), confirm(), prompt(), and toast notification
// with themed, centered Goldleaf Modal Windows across Desktop Web, Mobile Web & Android APK.
(function () {
  if (window.__glModalSystemLoaded) return;
  window.__glModalSystemLoaded = true;

  function glEsc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function injectModalStyles() {
    if (document.getElementById('glUniversalModalCss')) return;
    const st = document.createElement('style');
    st.id = 'glUniversalModalCss';
    st.textContent = `
      #toast{display:none!important}
      .gl-u-backdrop{position:fixed;inset:0;z-index:2147483000;background:rgba(12,22,18,0.58);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:grid;place-items:center;padding:16px;animation:glModalFade .14s ease-out}
      @keyframes glModalFade{from{opacity:0}to{opacity:1}}
      @keyframes glModalPop{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}
      .gl-u-dialog{width:min(410px,100%);max-height:90dvh;overflow-y:auto;background:var(--white,#ffffff);color:var(--ink,#1f2622);border:1px solid var(--line,#e2d9c6);border-radius:18px;padding:20px 20px 18px;box-shadow:0 24px 64px rgba(10,20,15,0.34);display:grid;gap:14px;animation:glModalPop .16s cubic-bezier(.22,1,.36,1);box-sizing:border-box}
      html[data-theme="dark"] .gl-u-dialog{background:#1f2723;color:#f3efe6;border-color:#3b4640;box-shadow:0 24px 64px rgba(0,0,0,0.62)}
      .gl-u-head{display:flex;align-items:flex-start;gap:12px}
      .gl-u-icon{width:40px;height:40px;min-width:40px;border-radius:12px;display:grid;place-items:center;font-size:19px;font-weight:800;flex-shrink:0}
      .gl-u-icon.tone-ok{background:rgba(16,185,129,0.14);color:#047857}
      .gl-u-icon.tone-danger{background:rgba(220,38,38,0.13);color:#dc2626}
      .gl-u-icon.tone-warn{background:rgba(217,119,6,0.15);color:#b45309}
      .gl-u-icon.tone-info{background:rgba(212,175,55,0.18);color:#9a6f1f}
      html[data-theme="dark"] .gl-u-icon.tone-ok{background:rgba(16,185,129,0.2);color:#6ee7b7}
      html[data-theme="dark"] .gl-u-icon.tone-danger{background:rgba(239,68,68,0.22);color:#fca5a5}
      html[data-theme="dark"] .gl-u-icon.tone-warn{background:rgba(245,158,11,0.22);color:#fcd34d}
      html[data-theme="dark"] .gl-u-icon.tone-info{background:rgba(212,175,55,0.22);color:#f5d88b}
      .gl-u-titles{min-width:0;flex:1}
      .gl-u-title{margin:0;font-size:16px;font-weight:750;line-height:1.3;color:var(--ink,#18231e)}
      html[data-theme="dark"] .gl-u-title{color:#f8f4ea}
      .gl-u-msg{margin:5px 0 0;font-size:13.5px;line-height:1.5;color:var(--muted,#525954);white-space:pre-line;word-break:break-word}
      html[data-theme="dark"] .gl-u-msg{color:#cdd4cf}
      .gl-u-close{width:30px;height:30px;min-width:30px;min-height:30px;padding:0;border-radius:8px;border:1px solid var(--line,#e2d9c6);background:transparent;color:var(--muted,#666);font-size:16px;line-height:1;display:grid;place-items:center;cursor:pointer;flex-shrink:0}
      .gl-u-input{width:100%;box-sizing:border-box;min-height:42px;padding:9px 12px;border-radius:10px;border:1.5px solid #c9a85c;background:var(--white,#fff);color:var(--ink,#1f2622);font-size:14.5px}
      html[data-theme="dark"] .gl-u-input{background:#161d1a;color:#f3efe6;border-color:#a58742}
      .gl-u-input.is-pin{text-align:center;font-size:21px;letter-spacing:7px;font-weight:700}
      .gl-u-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:2px}
      .gl-u-btn{min-height:40px;padding:0 18px;border-radius:10px;font-size:13.5px;font-weight:700;cursor:pointer;border:1px solid var(--line,#d8cfbe);background:var(--paper,#faf8f3);color:var(--ink,#222);transition:transform .08s ease,filter .12s ease}
      .gl-u-btn:active{transform:scale(.98)}
      html[data-theme="dark"] .gl-u-btn{background:#2a342f;border-color:#44514a;color:#f0ece2}
      .gl-u-btn.is-primary{background:#18392a;border-color:#18392a;color:#fdf6e3}
      .gl-u-btn.is-danger{background:#dc2626;border-color:#dc2626;color:#ffffff}
      html[data-theme="dark"] .gl-u-btn.is-primary{background:#d4af37;border-color:#d4af37;color:#11231b}
      @media(max-width:480px){.gl-u-dialog{padding:18px 16px 16px;border-radius:16px}.gl-u-actions{display:grid;grid-template-columns:1fr 1fr}.gl-u-actions.is-single{grid-template-columns:1fr}.gl-u-btn{width:100%;min-height:44px}}
    `;
    document.head.appendChild(st);
  }

  function classifyConfirm(msg, opts) {
    const t = String(msg || '');
    const isDanger = typeof opts?.danger === 'boolean'
      ? opts.danger
      : /\b(delete|remove|cancel|disconnect|discard|logout|replace|archive|clear|revoke)\b/i.test(t);
    const isWarn = !isDanger && /\b(leave|unsaved|reset|exceed|expired|already passed|without)\b/i.test(t);
    const isConvert = !isDanger && !isWarn && /\b(convert|accept|receive|apply|extend|create|restore)\b/i.test(t);
    return {
      tone: isDanger ? 'danger' : isWarn ? 'warn' : isConvert ? 'ok' : 'info',
      icon: opts?.icon || (isDanger ? '🗑️' : isWarn ? '⚠️' : isConvert ? '✓' : '💾'),
      title: opts?.title || (isDanger ? 'Confirm Action' : isWarn ? 'Please Confirm' : isConvert ? 'Confirm & Proceed' : 'Save Changes'),
      confirmText: opts?.confirmText || (/\bdelete\b/i.test(t) ? 'Delete' : /\bremove\b/i.test(t) ? 'Remove' : /\bcancel\b/i.test(t) ? 'Yes, Cancel' : /\bdisconnect\b/i.test(t) ? 'Disconnect' : /\bleave|discard\b/i.test(t) ? 'Discard & Leave' : /\bconvert\b/i.test(t) ? 'Convert' : /\brestore\b/i.test(t) ? 'Restore' : 'OK'),
      cancelText: opts?.cancelText || 'Cancel',
      danger: isDanger
    };
  }

  function classifyNotice(msg, opts) {
    const t = String(msg || '');
    const isErr = /\b(error|failed|invalid|required|cannot|could not|already|expired|blocked|limit|missing|not found|denied|incorrect|please enter|enter a|select a|select both|must be|only |needs attention)\b/i.test(t);
    const isOk = !isErr && /\b(saved|updated|deleted|completed|unlocked|copied|active|converted|dispatched|received|published|restored|switched|exported|applied|refreshed|created|recorded|released|cancelled|cleared|printed|sent|enabled|disabled|✓)\b/i.test(t);
    return {
      tone: opts?.tone || (isErr ? 'danger' : isOk ? 'ok' : 'info'),
      icon: opts?.icon || (isErr ? '⚠️' : isOk ? '✓' : 'ℹ️'),
      title: opts?.title || (isErr ? 'Attention' : isOk ? 'Done' : 'Notification'),
      okText: opts?.okText || 'OK'
    };
  }

  // Track last clicked interactive control so async rbCanLeave() can resume navigation cleanly
  window._glLastClickTarget = null;
  window._glBypassLeaveOnce = false;
  document.addEventListener('click', function (ev) {
    const btn = ev.target?.closest?.('button, a, [onclick]');
    if (btn && !btn.closest?.('.gl-u-backdrop')) window._glLastClickTarget = btn;
  }, true);

  window.glModalConfirm = function (messageOrOpts, opts = {}) {
    injectModalStyles();
    const isObj = messageOrOpts && typeof messageOrOpts === 'object';
    const msg = isObj ? (messageOrOpts.message || messageOrOpts.subtitle || '') : String(messageOrOpts || '');
    const cfg = classifyConfirm(msg, isObj ? messageOrOpts : opts);
    const onConfirmCb = isObj ? messageOrOpts.onConfirm : opts?.onConfirm;

    return new Promise(resolve => {
      document.getElementById('glUniversalConfirm')?.remove();
      const ov = document.createElement('div');
      ov.id = 'glUniversalConfirm';
      ov.className = 'gl-u-backdrop';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.innerHTML =
        '<div class="gl-u-dialog">'
        + '<div class="gl-u-head">'
        + '<span class="gl-u-icon tone-' + cfg.tone + '">' + cfg.icon + '</span>'
        + '<div class="gl-u-titles"><h3 class="gl-u-title">' + glEsc(cfg.title) + '</h3><p class="gl-u-msg">' + glEsc(msg) + '</p></div>'
        + '<button type="button" class="gl-u-close" data-gl-cancel aria-label="Close">×</button>'
        + '</div>'
        + '<div class="gl-u-actions">'
        + '<button type="button" class="gl-u-btn" data-gl-cancel>' + glEsc(cfg.cancelText) + '</button>'
        + '<button type="button" class="gl-u-btn ' + (cfg.danger ? 'is-danger' : 'is-primary') + '" data-gl-ok>' + glEsc(cfg.confirmText) + '</button>'
        + '</div></div>';

      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey);
        ov.remove();
        if (val && typeof onConfirmCb === 'function') {
          try { onConfirmCb(); } catch (err) { console.error(err); }
        }
        resolve(!!val);
      };
      const onKey = (ev) => {
        if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
        else if (ev.key === 'Enter' && document.activeElement?.closest?.('#glUniversalConfirm')) {
          ev.preventDefault();
          finish(document.activeElement?.hasAttribute('data-gl-cancel') ? false : true);
        }
      };
      ov.addEventListener('click', (ev) => {
        if (ev.target === ov || ev.target.closest('[data-gl-cancel]')) finish(false);
        else if (ev.target.closest('[data-gl-ok]')) finish(true);
      });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(ov);
      ov.querySelector('[data-gl-ok]')?.focus({ preventScroll: true });
    });
  };

  window.glConfirmAction = function (message, fn, opts) {
    window.glModalConfirm(message, opts).then(ok => {
      if (ok && typeof fn === 'function') fn();
    });
  };

  window.glModalPrompt = function (message, defaultValue = '', opts = {}) {
    injectModalStyles();
    const msg = String(message || 'Enter value:');
    const isPin = opts.isPin || /\b(pin|otp)\b/i.test(msg);
    const title = opts.title || (isPin ? 'Security Verification' : 'Enter Details');
    const icon = opts.icon || (isPin ? '🔐' : '✎');

    return new Promise(resolve => {
      document.getElementById('glUniversalPrompt')?.remove();
      const ov = document.createElement('div');
      ov.id = 'glUniversalPrompt';
      ov.className = 'gl-u-backdrop';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.innerHTML =
        '<form class="gl-u-dialog" id="glUniversalPromptForm">'
        + '<div class="gl-u-head">'
        + '<span class="gl-u-icon tone-' + (isPin ? 'warn' : 'info') + '">' + icon + '</span>'
        + '<div class="gl-u-titles"><h3 class="gl-u-title">' + glEsc(title) + '</h3><p class="gl-u-msg">' + glEsc(msg) + '</p></div>'
        + '<button type="button" class="gl-u-close" data-gl-cancel aria-label="Close">×</button>'
        + '</div>'
        + '<input name="val" class="gl-u-input ' + (isPin ? 'is-pin' : '') + '" type="' + (isPin ? 'password' : 'text') + '" ' + (isPin ? 'inputmode="numeric" maxlength="8"' : '') + ' autocomplete="off" value="' + glEsc(defaultValue) + '" placeholder="' + glEsc(opts.placeholder || (isPin ? '••••' : '')) + '">'
        + '<div class="gl-u-actions">'
        + '<button type="button" class="gl-u-btn" data-gl-cancel>' + glEsc(opts.cancelText || 'Cancel') + '</button>'
        + '<button type="submit" class="gl-u-btn is-primary">' + glEsc(opts.confirmText || 'OK') + '</button>'
        + '</div></form>';

      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey);
        ov.remove();
        resolve(val);
      };
      const onKey = (ev) => {
        if (ev.key === 'Escape') { ev.preventDefault(); finish(null); }
      };
      ov.addEventListener('click', (ev) => {
        if (ev.target === ov || ev.target.closest('[data-gl-cancel]')) finish(null);
      });
      ov.querySelector('#glUniversalPromptForm').onsubmit = function (ev) {
        ev.preventDefault();
        finish(String(this.elements.val.value ?? ''));
      };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(ov);
      const inp = ov.querySelector('input[name="val"]');
      if (inp) { inp.focus({ preventScroll: true }); inp.select?.(); }
    });
  };

  window.glModalAlert = function (message, opts = {}) {
    injectModalStyles();
    const msg = String(message || '').trim();
    if (!msg) return Promise.resolve();
    const cfg = classifyNotice(msg, opts);

    return new Promise(resolve => {
      document.getElementById('glUniversalNotice')?.remove();
      const ov = document.createElement('div');
      ov.id = 'glUniversalNotice';
      ov.className = 'gl-u-backdrop';
      ov.setAttribute('role', 'alertdialog');
      ov.setAttribute('aria-modal', 'true');
      ov.innerHTML =
        '<div class="gl-u-dialog">'
        + '<div class="gl-u-head">'
        + '<span class="gl-u-icon tone-' + cfg.tone + '">' + cfg.icon + '</span>'
        + '<div class="gl-u-titles"><h3 class="gl-u-title">' + glEsc(cfg.title) + '</h3><p class="gl-u-msg">' + glEsc(msg) + '</p></div>'
        + '<button type="button" class="gl-u-close" data-gl-ok aria-label="Close">×</button>'
        + '</div>'
        + '<div class="gl-u-actions is-single">'
        + '<button type="button" class="gl-u-btn is-primary" data-gl-ok>' + glEsc(cfg.okText) + '</button>'
        + '</div></div>';

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        document.removeEventListener('keydown', onKey);
        ov.remove();
        resolve();
      };
      const onKey = (ev) => {
        if (ev.key === 'Escape' || ev.key === 'Enter') { ev.preventDefault(); finish(); }
      };
      ov.addEventListener('click', (ev) => {
        if (ev.target === ov || ev.target.closest('[data-gl-ok]')) finish();
      });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(ov);
      ov.querySelector('[data-gl-ok].is-primary')?.focus({ preventScroll: true });
    });
  };

  // Universal modal-backed say() notification + window.alert override
  window.glModalSay = function (msg, opts) {
    const clean = String(msg ?? '').trim();
    if (!clean) return;
    // Keep #toast element clean/hidden so no double toast appears
    const toast = document.getElementById('toast');
    if (toast) toast.textContent = '';
    return window.glModalAlert(clean, opts);
  };

  try {
    window.alert = function (msg) { return window.glModalAlert(msg); };
  } catch (_) {}

  // Universal async leave guard replacement for rbCanLeave()
  window.glCheckCanLeave = function (isDirty) {
    if (window._glBypassLeaveOnce) {
      window._glBypassLeaveOnce = false;
      return true;
    }
    if (!isDirty) return true;
    const retryTarget = window._glLastClickTarget;
    window.glModalConfirm('Leave this entry and discard the unsaved changes?', {
      title: 'Unsaved Changes',
      confirmText: 'Discard & Leave',
      cancelText: 'Stay Here',
      danger: true,
      icon: '⚠️'
    }).then(ok => {
      if (!ok) return;
      document.querySelectorAll('form[data-entry-dirty="1"]').forEach(f => { f.dataset.entryDirty = '0'; });
      window._glBypassLeaveOnce = true;
      if (retryTarget && document.contains(retryTarget)) {
        retryTarget.click();
      }
      setTimeout(() => { window._glBypassLeaveOnce = false; }, 120);
    });
    return false;
  };

  // ======================== BUILT-IN IN-APP OTP & ADMIN APPROVAL ENGINE ========================
  window._glLocalOtpPendingIds = window._glLocalOtpPendingIds || new Set();
  window._glShownAdminOtpIds = window._glShownAdminOtpIds || new Set();

  window.glOtpRequests = function () {
    return (typeof db !== 'undefined' && Array.isArray(db?.retailDocuments) ? db.retailDocuments : [])
      .filter(d => d && (d.kind === 'retail-otp-request' || d.type === 'retail-otp-request'))
      .sort((a, b) => String(b.requestedAt || b.createdAt || '').localeCompare(String(a.requestedAt || a.createdAt || '')));
  };

  window.glDecideOtpRequest = function (reqId, approve, viaOtp = false) {
    if (typeof db === 'undefined' || !Array.isArray(db?.retailDocuments)) return false;
    const req = db.retailDocuments.find(d => d && d.id === reqId && (d.kind === 'retail-otp-request' || d.type === 'retail-otp-request'));
    if (!req) return false;
    const now = new Date().toISOString();
    req.status = approve ? 'Approved' : 'Denied';
    req.decidedBy = (typeof session !== 'undefined' && session?.user?.email) || 'Shop Admin';
    req.decidedAt = now;
    req.method = viaOtp ? 'In-App OTP Code' : 'Admin Modal Action';
    req.updatedAt = now;
    if (typeof save === 'function') save();
    document.getElementById('glAdminOtpModal')?.remove();
    if (typeof render === 'function') render();
    return true;
  };

  window.glShowAdminOtpNotificationModal = function (req) {
    if (!req || req.status !== 'Pending') return;
    if (document.getElementById('glAdminOtpModal') || document.getElementById('glStaffOtpWaitModal')) return;
    injectModalStyles();
    window._glShownAdminOtpIds.add(req.id);
    const ov = document.createElement('div');
    ov.id = 'glAdminOtpModal';
    ov.className = 'gl-u-backdrop';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML =
      '<div class="gl-u-dialog">'
      + '<div class="gl-u-head">'
      + '<span class="gl-u-icon tone-warn">🔐</span>'
      + '<div class="gl-u-titles"><h3 class="gl-u-title">Admin Approval Request · ' + glEsc(req.requestNo || 'OTP') + '</h3>'
      + '<p class="gl-u-msg"><b>' + glEsc(req.actionLabel || 'Protected Action') + '</b>\n'
      + glEsc(req.recordSummary || '') + '\nRequested by: ' + glEsc(req.requestedBy || 'Staff') + '</p></div>'
      + '<button type="button" class="gl-u-close" data-otp-close aria-label="Close">×</button>'
      + '</div>'
      + '<div style="text-align:center;padding:12px;border-radius:12px;border:1.5px dashed #d4af37;background:rgba(212,175,55,0.09)">'
      + '<div style="font-size:11px;font-weight:750;text-transform:uppercase;letter-spacing:.7px;opacity:.75">Built-in In-App OTP Code</div>'
      + '<div style="font-size:26px;font-weight:850;letter-spacing:8px;font-family:monospace;margin-top:4px;color:#18392a">' + glEsc(req.otpCode || '------') + '</div>'
      + '</div>'
      + '<div class="gl-u-actions">'
      + '<button type="button" class="gl-u-btn is-danger" data-otp-deny>✕ Deny</button>'
      + '<button type="button" class="gl-u-btn is-primary" data-otp-allow>✓ Allow &amp; Approve</button>'
      + '</div></div>';
    ov.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-otp-allow]')) {
        window.glDecideOtpRequest(req.id, true, false);
        window.glModalSay('✓ Approved ' + (req.actionLabel || 'request') + ' (' + (req.requestNo || '') + ').');
      } else if (ev.target.closest('[data-otp-deny]')) {
        window.glDecideOtpRequest(req.id, false, false);
        window.glModalSay('Request ' + (req.requestNo || '') + ' denied.');
      } else if (ev.target === ov || ev.target.closest('[data-otp-close]')) {
        ov.remove();
      }
    });
    document.body.appendChild(ov);
  };

  window.glRequireOtp = function (otpKey, actionLabel = 'Protected Action', recordSummary = '') {
    const cfg = (typeof db !== 'undefined' && Array.isArray(db?.retailDocuments) ? db.retailDocuments : [])
      .find(d => d && (d.kind === 'retail-app-config' || d.type === 'retail-app-config')) || {};
    if (!cfg.otpMasterEnabled || !cfg[otpKey]) return Promise.resolve(true);

    injectModalStyles();
    if (!Array.isArray(db.retailDocuments)) db.retailDocuments = [];
    const now = new Date();
    const req = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('otp-' + Date.now()),
      kind: 'retail-otp-request',
      type: 'retail-otp-request',
      accountType: 'customer',
      requestNo: 'OTP-' + String(Date.now()).slice(-5),
      otpKey,
      actionLabel,
      recordSummary: String(recordSummary || '').trim(),
      otpCode: String(Math.floor(100000 + Math.random() * 900000)),
      requestedBy: (typeof session !== 'undefined' && session?.user?.email) || 'Staff',
      requestedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 10 * 60000).toISOString(),
      status: 'Pending',
      decidedBy: '',
      decidedAt: '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };
    window._glLocalOtpPendingIds.add(req.id);
    db.retailDocuments.unshift(req);
    if (typeof save === 'function') save();

    return new Promise(resolve => {
      document.getElementById('glStaffOtpWaitModal')?.remove();
      const ov = document.createElement('div');
      ov.id = 'glStaffOtpWaitModal';
      ov.className = 'gl-u-backdrop';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.innerHTML =
        '<form class="gl-u-dialog" id="glStaffOtpWaitForm">'
        + '<div class="gl-u-head">'
        + '<span class="gl-u-icon tone-warn">🔐</span>'
        + '<div class="gl-u-titles"><h3 class="gl-u-title">In-App Admin Approval Required</h3>'
        + '<p class="gl-u-msg"><b>' + glEsc(actionLabel) + '</b>' + (recordSummary ? ' · ' + glEsc(recordSummary) : '') + '\nRequest <b>' + glEsc(req.requestNo) + '</b> has been sent to Shop Admin App.\nWaiting for Admin to tap <b>Allow</b> — or enter the 6-digit in-app OTP below:</p></div>'
        + '<button type="button" class="gl-u-close" data-gl-cancel aria-label="Cancel">×</button>'
        + '</div>'
        + '<input name="otp" class="gl-u-input is-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••">'
        + '<div id="glStaffOtpErr" style="color:#dc2626;font-size:12px;font-weight:600;display:none"></div>'
        + '<div style="font-size:11.5px;color:var(--muted,#666);display:flex;align-items:center;justify-content:space-between;gap:6px"><span>⏳ Auto-checking Admin approval…</span><span>Code ref: <b>' + glEsc(req.requestNo) + '</b></span></div>'
        + '<div class="gl-u-actions">'
        + '<button type="button" class="gl-u-btn is-danger" data-gl-cancel>Cancel / Deny</button>'
        + '<button type="submit" class="gl-u-btn is-primary">✓ Verify OTP</button>'
        + '</div></form>';

      let finished = false;
      const pollTimer = setInterval(() => {
        if (finished) return;
        const latest = (db.retailDocuments || []).find(d => d && d.id === req.id);
        if (latest?.status === 'Approved') finish(true);
        else if (latest?.status === 'Denied') { finish(false); window.glModalSay('Action denied by Shop Admin (' + req.requestNo + ').'); }
      }, 1500);

      const finish = (ok) => {
        if (finished) return;
        finished = true;
        clearInterval(pollTimer);
        window._glLocalOtpPendingIds.delete(req.id);
        document.removeEventListener('keydown', onKey);
        ov.remove();
        resolve(!!ok);
      };
      const onKey = (ev) => {
        if (ev.key === 'Escape') { ev.preventDefault(); window.glDecideOtpRequest(req.id, false, false); finish(false); }
      };
      ov.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-gl-cancel]')) {
          window.glDecideOtpRequest(req.id, false, false);
          finish(false);
        }
      });
      ov.querySelector('#glStaffOtpWaitForm').onsubmit = function (ev) {
        ev.preventDefault();
        const entered = String(this.elements.otp.value || '').trim();
        const errEl = ov.querySelector('#glStaffOtpErr');
        if (entered === req.otpCode) {
          window.glDecideOtpRequest(req.id, true, true);
          finish(true);
        } else {
          errEl.textContent = 'Invalid 6-digit In-App OTP. Check Admin App notification or Settings → OTP Approvals.';
          errEl.style.display = 'block';
          this.elements.otp.value = '';
          this.elements.otp.focus();
        }
      };
      document.addEventListener('keydown', onKey);
      document.body.appendChild(ov);
      ov.querySelector('input[name="otp"]')?.focus({ preventScroll: true });
    });
  };

  // Watch for incoming staff OTP approval requests on Admin devices
  if (!window.__glOtpWatcherStarted) {
    window.__glOtpWatcherStarted = true;
    setInterval(() => {
      try {
        if (typeof session === 'undefined' || !session || typeof db === 'undefined' || !db?.retailDocuments) return;
        const myEmail = String(session?.user?.email || '').trim().toLowerCase();
        const pending = window.glOtpRequests().find(r =>
          r.status === 'Pending' &&
          !window._glLocalOtpPendingIds.has(r.id) &&
          !window._glShownAdminOtpIds.has(r.id) &&
          (!r.expiresAt || Date.parse(r.expiresAt) > Date.now()) &&
          (String(r.requestedBy || '').trim().toLowerCase() !== myEmail || window._glForceAdminOtpDemo)
        );
        if (pending) window.glShowAdminOtpNotificationModal(pending);
      } catch (_) {}
    }, 2500);
  }
})();
