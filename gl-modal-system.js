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
      #glAnnBellBtn{position:relative!important;overflow:visible!important}
      .gl-bell-badge{position:absolute;top:-4px;right:-4px;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#dc2626;color:#fff;font-size:10px;font-weight:800;line-height:17px;text-align:center;box-shadow:0 2px 6px rgba(220,38,38,.45);pointer-events:none}
      .gl-bell-badge.hidden{display:none!important}
      .gl-ann-backdrop{position:fixed;inset:0;z-index:2147482900;background:rgba(12,22,18,0.42);backdrop-filter:blur(2px);display:flex;justify-content:flex-end;align-items:flex-start;padding:54px 14px 14px;animation:glModalFade .13s ease-out}
      .gl-ann-panel{width:min(420px,100%);max-height:calc(100dvh - 72px);display:flex;flex-direction:column;background:var(--white,#ffffff);color:var(--ink,#1e2421);border:1px solid var(--line,#dfd6c3);border-radius:16px;box-shadow:0 22px 58px rgba(10,20,15,.3);overflow:hidden;animation:glModalPop .15s cubic-bezier(.22,1,.36,1)}
      html[data-theme="dark"] .gl-ann-panel{background:#1f2723;color:#f3efe6;border-color:#3a453f}
      .gl-ann-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-bottom:1px solid var(--line,#e6dfd1);background:var(--paper,#faf8f3)}
      html[data-theme="dark"] .gl-ann-head{background:#18201c;border-color:#333d38}
      .gl-ann-tabs{display:flex;gap:5px;padding:8px 10px;border-bottom:1px solid var(--line,#ece6d9);overflow-x:auto;flex-shrink:0;scrollbar-width:none}
      .gl-ann-tabs::-webkit-scrollbar{display:none}
      .gl-ann-tab{min-height:28px!important;height:28px!important;padding:0 9px!important;border-radius:999px!important;font-size:11.2px!important;font-weight:700!important;border:1px solid var(--line,#ddd4c0)!important;background:var(--paper,#faf8f3)!important;color:var(--ink,#2c332f)!important;white-space:nowrap;cursor:pointer;flex-shrink:0}
      .gl-ann-print-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 10px;border-bottom:1px solid var(--line,#ece6d9);background:rgba(15,76,50,0.05);font-size:11.5px;flex-shrink:0}
      html[data-theme="dark"] .gl-ann-print-bar{background:rgba(212,175,55,0.08)}
      .gl-ann-tab.active{background:#18392a!important;border-color:#18392a!important;color:#fdf6e3!important}
      html[data-theme="dark"] .gl-ann-tab.active{background:#d4af37!important;border-color:#d4af37!important;color:#11231b!important}
      .gl-ann-list{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px}
      .gl-ann-item{display:flex;align-items:flex-start;gap:10px;padding:10px 11px;border-radius:11px;border:1px solid var(--line,#e5ded0);border-left:3.5px solid #d4af37;background:var(--white,#fff)}
      html[data-theme="dark"] .gl-ann-item{background:#252f2a;border-color:#3b4640}
      .gl-ann-item.tone-ok{border-left-color:#059669}
      .gl-ann-item.tone-danger{border-left-color:#dc2626}
      .gl-ann-item.tone-warn{border-left-color:#d97706}
      .gl-ann-item-ico{width:28px;height:28px;min-width:28px;border-radius:8px;display:grid;place-items:center;font-size:14px;background:rgba(212,175,55,0.14);flex-shrink:0}
      .gl-ann-item-body{flex:1;min-width:0}
      .gl-ann-item-title{font-size:12.5px;font-weight:750;line-height:1.3;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .gl-ann-item-msg{font-size:12px;line-height:1.4;color:var(--muted,#565d58);margin-top:2px;word-break:break-word}
      html[data-theme="dark"] .gl-ann-item-msg{color:#c9d0cb}
      .gl-ann-item-time{font-size:10.5px;color:var(--muted,#7d827e);margin-top:4px}
      .gl-ann-dismiss{width:26px!important;height:26px!important;min-width:26px!important;min-height:26px!important;padding:0!important;border-radius:7px!important;border:1px solid var(--line,#e2d9c6)!important;background:transparent!important;color:var(--muted,#666)!important;font-size:15px!important;line-height:1!important;display:grid!important;place-items:center!important;cursor:pointer;flex-shrink:0}
      .gl-ann-dismiss:hover{background:#fee2e2!important;border-color:#fca5a5!important;color:#dc2626!important}
      .gl-web-pop{position:fixed;top:max(10px,env(safe-area-inset-top,10px));left:50%;transform:translateX(-50%);z-index:2147483100;display:inline-flex;align-items:center;gap:9px;width:auto;min-width:min(240px,calc(100vw - 24px));max-width:min(410px,calc(100vw - 24px));padding:8px 11px 9px;border-radius:14px;background:#fffdf6;color:#14281e;border:1px solid rgba(212,175,55,0.78);border-left:4px solid #0f4c32;box-shadow:0 14px 34px rgba(10,20,15,.22),0 2px 6px rgba(212,175,55,.22);font-family:Inter,system-ui,-apple-system,sans-serif;overflow:hidden;animation:glToastIn .16s cubic-bezier(.22,1,.36,1) both;transition:opacity .26s ease,transform .26s cubic-bezier(.4,0,.2,1)}
      @keyframes glToastIn{from{opacity:0;transform:translate(-50%,-10px) scale(.94)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
      .gl-web-pop.is-leaving{opacity:0;transform:translate(-50%,-6px) scale(.91)}
      html[data-theme="dark"] .gl-web-pop{background:#14201a;color:#f3efe6;border-color:rgba(212,175,55,0.62);border-left-color:#34d399;box-shadow:0 14px 36px rgba(0,0,0,.52)}
      .gl-web-pop-badge{width:24px;height:24px;min-width:24px;border-radius:8px;display:grid;place-items:center;font-size:12px;font-weight:800;background:rgba(15,76,50,0.11);color:#0f4c32;border:1px solid rgba(212,175,55,0.45);flex-shrink:0}
      html[data-theme="dark"] .gl-web-pop-badge{background:rgba(52,211,153,0.14);color:#6ee7b7}
      .gl-web-pop-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;text-align:left}
      .gl-web-pop-eyebrow{font-size:9px;font-weight:800;letter-spacing:1.15px;text-transform:uppercase;color:#9a6f1f;line-height:1.1}
      html[data-theme="dark"] .gl-web-pop-eyebrow{color:#f3cf75}
      .gl-web-pop-text{font-size:12.2px;font-weight:600;line-height:1.32;letter-spacing:.01em;color:inherit;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
      .gl-web-pop.tone-danger{border-left-color:#dc2626;border-color:rgba(220,38,38,0.45)}
      .gl-web-pop.tone-danger .gl-web-pop-badge{background:rgba(220,38,38,0.12);color:#dc2626;border-color:rgba(220,38,38,0.3)}
      .gl-web-pop.tone-danger .gl-web-pop-eyebrow{color:#dc2626}
      .gl-web-pop.tone-warn{border-left-color:#d97706;border-color:rgba(217,119,6,0.48)}
      .gl-web-pop.tone-warn .gl-web-pop-badge{background:rgba(217,119,6,0.13);color:#b45309;border-color:rgba(217,119,6,0.32)}
      .gl-web-pop.tone-warn .gl-web-pop-eyebrow{color:#b45309}
      .gl-web-pop-bar{position:absolute;left:0;bottom:0;height:2px;width:100%;background:linear-gradient(90deg,#0f4c32,#d4af37);transform-origin:left center;animation:glToastBar 2.1s linear forwards}
      .gl-web-pop.tone-warn .gl-web-pop-bar{background:linear-gradient(90deg,#d97706,#fbbf24)}
      .gl-web-pop.tone-danger .gl-web-pop-bar{background:linear-gradient(90deg,#dc2626,#f87171)}
      @keyframes glToastBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}
      .gl-web-pop button{border:0;background:rgba(15,76,50,0.08);color:inherit;width:22px;height:22px;min-width:22px;min-height:22px;padding:0;border-radius:999px;cursor:pointer;font-size:13px;line-height:1;display:grid;place-items:center;flex-shrink:0;opacity:.75}
      .gl-web-pop button:hover{opacity:1;background:rgba(15,76,50,0.16)}
      @media(max-width:520px){.gl-web-pop{top:calc(52px + env(safe-area-inset-top,0px));width:calc(100vw - 20px);max-width:390px;padding:8px 11px 9px;border-radius:13px;box-shadow:0 14px 36px rgba(10,28,20,.26)}.gl-web-pop-text{font-size:12px}}
      .gl-wa-wrap{display:flex;align-items:center;gap:5px;width:100%}.gl-wa-wrap>input{flex:1;min-width:0}
      .gl-wa-btn{width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;padding:0!important;margin:0!important;border-radius:8px!important;border:1.3px solid #16a34a!important;background:#f0fdf4!important;color:#15803d!important;display:inline-grid!important;place-items:center!important;flex:0 0 34px!important;cursor:pointer}
      .gl-wa-btn:hover{background:#dcfce7!important}.gl-wa-btn.is-verified{background:#15803d!important;color:#fff!important;border-color:#15803d!important}
      .gl-wa-badge{font-size:10px;font-weight:800;color:#15803d;background:#dcfce7;border:1px solid #86efac;border-radius:999px;padding:2px 6px;white-space:nowrap}
      @media(max-width:480px){.gl-u-dialog{padding:18px 16px 16px;border-radius:16px}.gl-u-actions{display:grid;grid-template-columns:1fr 1fr}.gl-u-actions.is-single{grid-template-columns:1fr}.gl-u-btn{width:100%;min-height:44px}.gl-ann-backdrop{padding:52px 8px 10px}.gl-ann-tabs{flex-wrap:wrap!important;overflow-x:visible!important}}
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

  // ======================== UNIFIED ANNOUNCEMENTS & NOTIFICATIONS FEED ========================
  function notifScopeKey() {
    const isAdmin = !!(typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin);
    const sid = isAdmin ? 'super-admin' : ((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'default-shop');
    return 'goldleaf_notif_feed_' + sid;
  }
  function dismissedAnnKey() {
    const isAdmin = !!(typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin);
    const sid = isAdmin ? 'super-admin' : ((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || 'default-shop');
    return 'goldleaf_dismissed_ann_' + sid;
  }
  function readNotifFeed() {
    try {
      const arr = JSON.parse(localStorage.getItem(notifScopeKey()) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }
  function writeNotifFeed(list) {
    try { localStorage.setItem(notifScopeKey(), JSON.stringify(list.slice(0, 80))); } catch (_) {}
  }
  function readDismissedAnns() {
    try { return new Set(JSON.parse(localStorage.getItem(dismissedAnnKey()) || '[]')); } catch (_) { return new Set(); }
  }
  function writeDismissedAnns(set) {
    try { localStorage.setItem(dismissedAnnKey(), JSON.stringify([...set].slice(-200))); } catch (_) {}
  }

  // ======================== BUBBLE SOUND ENGINE (Web Audio API — zero external assets) ========================
  let _glAudioCtx = null;
  function glGetAudioCtx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!_glAudioCtx) _glAudioCtx = new AC();
      if (_glAudioCtx.state === 'suspended') _glAudioCtx.resume().catch(() => {});
      return _glAudioCtx;
    } catch (_) { return null; }
  }
  if (!window.__glAudioUnlockBound) {
    window.__glAudioUnlockBound = true;
    const unlock = () => { try { glGetAudioCtx(); } catch (_) {} };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock, { passive: true });
  }
  window.glIsNotifSoundEnabled = function () {
    try { return localStorage.getItem('goldleaf_notif_sound') !== 'off'; } catch (_) { return true; }
  };
  window.glToggleNotifSound = function () {
    const next = !window.glIsNotifSoundEnabled();
    try { localStorage.setItem('goldleaf_notif_sound', next ? 'on' : 'off'); } catch (_) {}
    if (next) window.glPlayBubbleSound('normal');
    if (document.getElementById('glAnnModal')) window.glOpenNotificationsPanel(window._glAnnActiveTab || 'All', true);
    return next;
  };
  window.glPlayBubbleSound = function (variant = 'normal') {
    if (!window.glIsNotifSoundEnabled()) return;
    const ctx = glGetAudioCtx();
    if (!ctx) return;
    try {
      const playChime = (startAt, fStart, fEnd, dur, peak, type = 'triangle') => {
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const gain = ctx.createGain();
        const overGain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(fStart, startAt);
        osc.frequency.exponentialRampToValueAtTime(fEnd, startAt + dur * 0.7);
        over.type = 'sine';
        over.frequency.setValueAtTime(fStart * 2, startAt);
        over.frequency.exponentialRampToValueAtTime(fEnd * 2, startAt + dur * 0.7);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, startAt + dur);
        overGain.gain.setValueAtTime(0.001, startAt);
        overGain.gain.exponentialRampToValueAtTime(peak * 0.38, startAt + 0.012);
        overGain.gain.exponentialRampToValueAtTime(0.0008, startAt + dur * 0.85);
        osc.connect(gain);
        over.connect(overGain);
        gain.connect(ctx.destination);
        overGain.connect(ctx.destination);
        osc.start(startAt);
        over.start(startAt);
        osc.stop(startAt + dur + 0.02);
        over.stop(startAt + dur + 0.02);
      };
      const t = ctx.currentTime + 0.005;
      if (variant === 'urgent' || variant === 'otp') {
        playChime(t, 587.33, 880, 0.16, 0.62, 'triangle');
        playChime(t + 0.14, 783.99, 1174.66, 0.22, 0.64, 'triangle');
        playChime(t + 0.30, 1046.5, 1318.5, 0.26, 0.56, 'sine');
      } else {
        playChime(t, 523.25, 783.99, 0.15, 0.56, 'triangle');
        playChime(t + 0.12, 783.99, 1046.5, 0.22, 0.58, 'sine');
      }
    } catch (_) {}
  };

  function isPrintNotifText(msg, title) {
    const s = (String(title || '') + ' ' + String(msg || '')).trim();
    return /\b(printer|printers|print\s*queue|print\s*queues|print\s*bridge|print\s*helper|print\s*station|thermal|citizen|lan\s*test|reprint|cloud\s*print|bluetooth\s*printer|sender-only|80mm|58mm)\b|printed\s+(?:successfully|via|on|to)\b|sent\s+to\s+.*print/i.test(s);
  }
  function isPrintNotification(it) {
    return !!(it && (it.category === 'print' || isPrintNotifText(it.message, it.title)));
  }

  window.glPushNotification = function ({ title = '', message = '', category = 'activity', tone = 'info', icon = '🔔', sourceId = '', route = '', undo = null, silent = false } = {}) {
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) return null;
    if ((category === 'activity' || category === 'alert') && isPrintNotifText(cleanMsg, title)) {
      category = 'print';
      if (!icon || icon === '🔔' || icon === '✓' || icon === 'ℹ️') icon = '🖨️';
    }
    const list = readNotifFeed();
    const now = Date.now();
    // Avoid duplicate burst of exact same message within 3 seconds
    if (list[0] && list[0].message === cleanMsg && (now - Date.parse(list[0].createdAt || 0)) < 3000) {
      window.glSyncBellBadge();
      return list[0];
    }
    let safeUndo = null;
    if (undo && undo.collection && undo.id) {
      try {
        safeUndo = {
          collection: String(undo.collection),
          id: String(undo.id),
          actionType: String(undo.actionType || (undo.prevRecord ? 'restore' : 'remove')),
          prevRecord: undo.prevRecord ? JSON.parse(JSON.stringify(undo.prevRecord)) : null
        };
      } catch (_) { safeUndo = null; }
    }
    const item = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('ntf-' + now + '-' + Math.random().toString(36).slice(2, 6)),
      source: 'feed',
      sourceId,
      category,
      tone,
      icon,
      title: String(title || (tone === 'ok' ? 'Updated' : tone === 'danger' ? 'Alert' : 'Notification')).trim(),
      message: cleanMsg,
      route: String(route || ''),
      undo: safeUndo,
      reverted: false,
      read: false,
      createdAt: new Date(now).toISOString()
    };
    list.unshift(item);
    writeNotifFeed(list);
    window.glSyncBellBadge();
    if (!silent) window.glPlayBubbleSound(category === 'otp' || category === 'announcement' || tone === 'danger' ? 'urgent' : 'normal');
    if (document.getElementById('glAnnModal')) window.glOpenNotificationsPanel(window._glAnnActiveTab || 'All', true);
    return item;
  };

  window.glOpenNotificationRoute = function (route) {
    document.getElementById('glAnnModal')?.remove();
    if (!route) return;
    try {
      if (typeof window.erpOpenPage === 'function') window.erpOpenPage(route);
      else if (typeof window.setPage === 'function') window.setPage(route);
      else if (typeof page !== 'undefined') { page = route; if (typeof render === 'function') render(); }
    } catch (_) {}
  };

  window.glUndoNotification = async function (notifId) {
    const list = readNotifFeed();
    const item = list.find(x => x && x.id === notifId);
    if (!item || !item.undo || item.reverted) return false;
    const u = item.undo;
    const label = u.actionType === 'remove'
      ? ('Undo creation of ' + (item.title || 'this entry') + ' and remove it?')
      : (u.prevRecord
        ? ('Revert / restore ' + (item.title || 'this entry') + ' back to its previous state?')
        : 'Undo this change?');
    const ok = await window.glModalConfirm(label, {
      title: 'Undo / Revert Change',
      confirmText: u.actionType === 'remove' ? 'Undo & Remove' : 'Revert / Restore',
      cancelText: 'Cancel',
      danger: u.actionType === 'remove'
    });
    if (!ok) return false;
    if (typeof db === 'undefined' || !db) return false;

    const col = u.collection;
    if (!Array.isArray(db[col])) db[col] = [];
    const delKey = col === 'retailDocuments' ? 'deletedRetailDocumentIds'
      : col === 'sales' ? 'deletedSaleIds'
      : col === 'payments' ? 'deletedPaymentIds'
      : '';

    if (u.actionType === 'remove') {
      db[col] = db[col].filter(r => r && r.id !== u.id);
      if (delKey) {
        if (!Array.isArray(db[delKey])) db[delKey] = [];
        if (!db[delKey].includes(u.id)) db[delKey].push(u.id);
      }
    } else if (u.prevRecord) {
      const restored = JSON.parse(JSON.stringify(u.prevRecord));
      restored.updatedAt = new Date().toISOString();
      const idx = db[col].findIndex(r => r && r.id === u.id);
      if (idx >= 0) db[col][idx] = restored;
      else db[col].push(restored);
      if (delKey && Array.isArray(db[delKey])) {
        db[delKey] = db[delKey].filter(x => x !== u.id);
      }
    } else {
      return false;
    }

    item.reverted = true;
    item.revertedAt = new Date().toISOString();
    writeNotifFeed(list);
    try { if (typeof save === 'function') save(); } catch (_) {}
    try { if (typeof render === 'function') render(); } catch (_) {}
    window.glPushNotification({
      title: 'Reverted · ' + item.title,
      message: (u.actionType === 'remove' ? 'Undid newly created entry.' : 'Restored previous record snapshot.') + ' ' + (item.message || ''),
      category: 'activity',
      tone: 'info',
      icon: '↩',
      route: item.route || ''
    });
    if (document.getElementById('glAnnModal')) window.glOpenNotificationsPanel(window._glAnnActiveTab || 'All', true);
    return true;
  };

  window.glGetUnifiedNotifications = function () {
    const dismissed = readDismissedAnns();
    const sid = (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_id) || '';
    const isAdmin = !!(typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin);
    let anns = [];
    try {
      anns = JSON.parse(localStorage.getItem('goldleaf_platform_announcements') || '[]')
        .filter(a => a && a.active !== false && !dismissed.has(a.id) && (isAdmin || !a.targetShop || a.targetShop === 'ALL' || a.targetShop === sid))
        .map(a => ({
          id: a.id,
          source: 'announcement',
          category: 'announcement',
          tone: a.severity === 'urgent' ? 'danger' : 'info',
          icon: a.severity === 'urgent' ? '🚨' : '📢',
          title: a.title || 'Announcement',
          message: a.message || '',
          read: false,
          createdAt: a.createdAt || ''
        }));
    } catch (_) {}

    const otpItems = (typeof window.glOtpRequests === 'function' ? window.glOtpRequests() : [])
      .filter(r => r && r.status === 'Pending' && !dismissed.has('otp:' + r.id))
      .map(r => ({
        id: r.id,
        source: 'otp',
        category: 'otp',
        tone: 'warn',
        icon: '🔐',
        title: 'OTP Approval · ' + (r.actionLabel || 'Action') + ' (' + (r.requestNo || '') + ')',
        message: (r.recordSummary ? r.recordSummary + ' · ' : '') + 'By ' + (r.requestedBy || 'Staff') + ' · In-App OTP: ' + (r.otpCode || ''),
        otpCode: r.otpCode || '',
        read: false,
        createdAt: r.requestedAt || r.createdAt || ''
      }));

    const feed = readNotifFeed();
    return [...otpItems, ...anns, ...feed]
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  };

  window.glSyncBellBadge = function () {
    const btn = document.getElementById('glAnnBellBtn');
    if (!btn) return;
    const all = window.glGetUnifiedNotifications();
    const count = all.length;
    let badge = document.getElementById('glAnnBellBadge');
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'glAnnBellBadge';
      badge.className = 'gl-bell-badge';
      btn.appendChild(badge);
    }
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.classList.toggle('hidden', count <= 0);
    btn.title = count > 0 ? ('Announcements & Notifications (' + count + ')') : 'Announcements & Notifications';
  };

  window.glDismissNotification = function (id, source) {
    if (source === 'announcement') {
      const set = readDismissedAnns();
      set.add(id);
      writeDismissedAnns(set);
    } else if (source === 'otp') {
      const set = readDismissedAnns();
      set.add('otp:' + id);
      writeDismissedAnns(set);
    } else {
      const list = readNotifFeed().filter(x => x.id !== id);
      writeNotifFeed(list);
    }
    window.glSyncBellBadge();
    if (document.getElementById('glAnnModal')) window.glOpenNotificationsPanel(window._glAnnActiveTab || 'All', true);
  };

  window.glClearAllNotifications = function () {
    const all = window.glGetUnifiedNotifications();
    const set = readDismissedAnns();
    all.forEach(x => {
      if (x.source === 'announcement') set.add(x.id);
      else if (x.source === 'otp') set.add('otp:' + x.id);
    });
    writeDismissedAnns(set);
    writeNotifFeed([]);
    window.glSyncBellBadge();
    if (document.getElementById('glAnnModal')) window.glOpenNotificationsPanel('All', true);
  };

  window.glClearPrintNotifications = function () {
    const kept = readNotifFeed().filter(x => !isPrintNotification(x));
    writeNotifFeed(kept);
    window.glSyncBellBadge();
    if (document.getElementById('glAnnModal')) window.glOpenNotificationsPanel('Print', true);
  };

  window.glOpenPrinterSettingsFromBell = function () {
    document.getElementById('glAnnModal')?.remove();
    try {
      if (typeof window.erpOpenPage === 'function') window.erpOpenPage('Settings');
      else if (typeof window.setPage === 'function') window.setPage('Settings');
      else if (typeof page !== 'undefined') { page = 'Settings'; if (typeof render === 'function') render(); }
      setTimeout(() => {
        try {
          if (typeof window.rgaOpenSetting === 'function') window.rgaOpenSetting('Printer', 'Printer');
        } catch (_) {}
      }, 60);
    } catch (_) {}
  };

  window._glAnnActiveTab = 'All';
  window.glOpenNotificationsPanel = function (tab = 'All', isRefresh = false) {
    injectModalStyles();
    window._glAnnActiveTab = tab || 'All';
    const all = window.glGetUnifiedNotifications();
    const printCount = all.filter(isPrintNotification).length;
    const filtered = all.filter(it => {
      if (tab === 'Announcements') return it.category === 'announcement';
      if (tab === 'Changes') return it.category === 'activity' && !isPrintNotification(it);
      if (tab === 'OTP & Alerts') return it.category === 'otp' || (!isPrintNotification(it) && (it.tone === 'danger' || it.tone === 'warn'));
      if (tab === 'Print') return isPrintNotification(it);
      return true;
    });
    const fmtWhen = (iso) => {
      if (!iso) return 'Just now';
      try { return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
      catch (_) { return String(iso).slice(0, 16).replace('T', ' '); }
    };
    const emptyMsg = tab === 'Print'
      ? 'No print alerts right now.<br><small>Direct LAN, USB, Mobile Cloud print queue, Bluetooth &amp; printer status alerts appear here automatically.</small>'
      : 'No notifications in this view.<br><small>All saves, edits, rate updates, OTP alerts, print alerts &amp; admin announcements appear here automatically.</small>';
    const rowsHtml = filtered.length
      ? filtered.map(it =>
          '<div class="gl-ann-item tone-' + glEsc(it.tone || 'info') + '">'
          + '<span class="gl-ann-item-ico">' + it.icon + '</span>'
          + '<div class="gl-ann-item-body">'
          + '<div class="gl-ann-item-title"><span>' + glEsc(it.title) + '</span></div>'
          + '<div class="gl-ann-item-msg">' + glEsc(it.message) + '</div>'
          + (it.source === 'otp'
            ? '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button type="button" class="primary" style="min-height:28px;padding:2px 10px;font-size:11.5px" onclick="glDecideOtpRequest(\'' + glEsc(it.id) + '\',true,false);glOpenNotificationsPanel(window._glAnnActiveTab,true)">✓ Allow</button><button type="button" class="rb-delete-btn" style="min-height:28px;padding:2px 10px;font-size:11.5px" onclick="glDecideOtpRequest(\'' + glEsc(it.id) + '\',false,false);glOpenNotificationsPanel(window._glAnnActiveTab,true)">✕ Deny</button></div>'
            : (it.undo || it.route || it.reverted
              ? '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center">'
                + (it.reverted
                  ? '<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:rgba(16,185,129,0.14);color:#0f5132;font-size:11px;font-weight:700">✓ Reverted</span>'
                  : (it.undo ? '<button type="button" style="min-height:27px;padding:2px 9px;font-size:11.2px;font-weight:700;border-radius:7px;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);color:var(--ink,#13251c);cursor:pointer" onclick="glUndoNotification(\'' + glEsc(it.id) + '\')">↩ ' + (it.undo.actionType === 'remove' ? 'Undo' : 'Revert / Restore') + '</button>' : ''))
                + (it.route ? '<button type="button" style="min-height:27px;padding:2px 9px;font-size:11.2px;font-weight:700;border-radius:7px;border:1px solid rgba(15,76,50,0.22);background:rgba(15,76,50,0.08);color:#0f4c32;cursor:pointer" onclick="glOpenNotificationRoute(\'' + glEsc(it.route) + '\')">👁 Open</button>' : '')
                + '</div>'
              : ''))
          + '<div class="gl-ann-item-time">' + glEsc(fmtWhen(it.createdAt)) + '</div>'
          + '</div>'
          + '<button type="button" class="gl-ann-dismiss" title="Dismiss" aria-label="Dismiss notification" onclick="glDismissNotification(\'' + glEsc(it.id) + '\',\'' + glEsc(it.source) + '\')">×</button>'
          + '</div>'
        ).join('')
      : '<div style="padding:28px 16px;text-align:center;color:var(--muted,#777);font-size:13px">' + emptyMsg + '</div>';

    const tabs = [
      ['All', 'All (' + all.length + ')'],
      ['Announcements', 'Announcements'],
      ['Changes', 'Changes'],
      ['OTP & Alerts', 'OTP & Alerts'],
      ['Print', '🖨️ Print' + (printCount ? ' (' + printCount + ')' : '')]
    ];
    const printSubBar = window._glAnnActiveTab === 'Print'
      ? '<div class="gl-ann-print-bar"><span style="font-weight:700;color:var(--ink,#13251c)">🖨️ Printer &amp; Queue Activity</span><div style="display:flex;gap:6px">'
        + '<button type="button" style="min-height:26px;padding:2px 8px;font-size:11px;font-weight:700;border-radius:7px;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);cursor:pointer" onclick="glOpenPrinterSettingsFromBell()">⚙ Printer Settings</button>'
        + (printCount ? '<button type="button" style="min-height:26px;padding:2px 8px;font-size:11px;font-weight:700;border-radius:7px;border:1px solid var(--line,#d6cfc0);background:var(--white,#fff);cursor:pointer" onclick="glClearPrintNotifications()">Clear Print</button>' : '')
        + '</div></div>'
      : '';
    const panelHtml =
      '<div class="gl-ann-panel" onclick="event.stopPropagation()">'
      + '<div class="gl-ann-head">'
      + '<div style="display:flex;align-items:center;gap:8px;min-width:0"><span style="font-size:18px">🔔</span><b style="font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Announcements &amp; Notifications</b></div>'
      + '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0">'
      + '<button type="button" style="min-height:28px;padding:2px 8px;font-size:12px;font-weight:700" title="' + (window.glIsNotifSoundEnabled() ? 'Bubble Sound ON (Click to Mute)' : 'Bubble Sound Muted (Click to Enable)') + '" onclick="glToggleNotifSound()">' + (window.glIsNotifSoundEnabled() ? '🔊' : '🔇') + '</button>'
      + (all.length ? '<button type="button" style="min-height:28px;padding:2px 9px;font-size:11.5px;font-weight:700" onclick="glClearAllNotifications()">Clear All</button>' : '')
      + '<button type="button" class="gl-u-close" onclick="document.getElementById(\'glAnnModal\')?.remove()" aria-label="Close">×</button>'
      + '</div></div>'
      + '<div class="gl-ann-tabs">' + tabs.map(([k, lbl]) => '<button type="button" class="gl-ann-tab ' + (window._glAnnActiveTab === k ? 'active' : '') + '" onclick="glOpenNotificationsPanel(\'' + k + '\',true)">' + glEsc(lbl) + '</button>').join('') + '</div>'
      + printSubBar
      + '<div class="gl-ann-list">' + rowsHtml + '</div>'
      + '</div>';

    let backdrop = document.getElementById('glAnnModal');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'glAnnModal';
      backdrop.className = 'gl-ann-backdrop';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.onclick = () => backdrop.remove();
      document.body.appendChild(backdrop);
    }
    backdrop.innerHTML = panelHtml;
    window.glSyncBellBadge();
  };
  window.glOpenAnnouncements = () => window.glOpenNotificationsPanel('All');

  // Rich audit notification helper for Quotation, Sales Bill, Purchase, Tag, Chit, Lot & Orders
  window._glLastRichNotifAt = 0;
  window.glPushRecordChange = function ({ module = 'Record', action = 'Saved', docNo = '', partyName = '', partyLabel = 'Customer', oldAmt = null, newAmt = null, oldWt = null, newWt = null, extra = '', tone = '', route = '', undo = null } = {}) {
    const fmtM = v => '₹' + Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    const fmtW = v => Number(v || 0).toFixed(3) + ' g';
    const act = String(action || 'Saved');
    const isDel = /delete|cancel|remove/i.test(act);
    const isEdit = /edit|update/i.test(act);
    const resolvedTone = tone || (isDel ? 'danger' : isEdit ? 'warn' : 'ok');
    const icon = isDel ? '🗑️' : isEdit ? '✎' : '✓';
    const title = module + ' ' + act + (docNo ? ' · ' + docNo : '');
    const parts = [];
    if (partyName) parts.push(partyLabel + ': ' + partyName);
    if (newWt != null && Number(newWt) > 0) parts.push('Wt: ' + fmtW(newWt));
    if (newAmt != null && Number(newAmt) > 0) parts.push('Total: ' + fmtM(newAmt));
    if (isEdit) {
      const diffs = [];
      if (oldAmt != null && newAmt != null && Math.abs(Number(oldAmt) - Number(newAmt)) >= 0.01) {
        diffs.push('Amt ' + fmtM(oldAmt) + ' → ' + fmtM(newAmt));
      }
      if (oldWt != null && newWt != null && Math.abs(Number(oldWt) - Number(newWt)) >= 0.001) {
        diffs.push('Wt ' + fmtW(oldWt) + ' → ' + fmtW(newWt));
      }
      if (diffs.length) parts.push('Changed: ' + diffs.join(' | '));
    }
    if (extra) parts.push(extra);
    const actor = (typeof session !== 'undefined' && session?.user?.email) || '';
    if (actor) parts.push('By: ' + actor);
    window._glLastRichNotifAt = Date.now();
    return window.glPushNotification({
      title,
      message: parts.join(' · ') || (module + ' ' + act.toLowerCase()),
      category: 'activity',
      tone: resolvedTone,
      icon,
      route,
      undo
    });
  };

  window.glShowWebPopup = function (msg, cfg = {}) {
    injectModalStyles();
    document.getElementById('glWebPopToast')?.remove();
    if (window._glWebPopTimer) clearTimeout(window._glWebPopTimer);
    if (window._glWebPopHideTimer) clearTimeout(window._glWebPopHideTimer);
    const el = document.createElement('div');
    el.id = 'glWebPopToast';
    el.className = 'gl-web-pop tone-' + (cfg.tone || 'ok');
    el.setAttribute('role', 'status');
    const cleanText = String(msg || '').replace(/^[✓ℹ️⚠️🗑️🛡️🔒⚡\s]+/, '').trim() || String(msg || '');
    const eyebrow = String(cfg.title || (cfg.tone === 'warn' ? 'Notice' : cfg.tone === 'danger' ? 'Alert' : 'Updated')).toUpperCase();
    el.innerHTML = '<span class="gl-web-pop-badge">' + (cfg.icon || '✓') + '</span>'
      + '<div class="gl-web-pop-copy"><span class="gl-web-pop-eyebrow">' + glEsc(eyebrow) + '</span><span class="gl-web-pop-text">' + glEsc(cleanText) + '</span></div>'
      + '<button type="button" aria-label="Close" onclick="this.parentElement.remove()">×</button>'
      + '<span class="gl-web-pop-bar"></span>';
    document.body.appendChild(el);
    window._glWebPopHideTimer = setTimeout(() => { el.classList.add('is-leaving'); }, 2050);
    window._glWebPopTimer = setTimeout(() => { el.remove(); }, 2320);
  };

  // Universal say(): Shows immediate feedback RIGHT ON THE WEBSITE (popup toast / alert modal).
  // ONLY actual record edits/changes (via glPushRecordChange), OTP approvals, Announcements & Print alerts go to the Notification Bell!
  window.glModalSay = function (msg, opts = {}) {
    const clean = String(msg ?? '').trim();
    if (!clean) return;
    const toast = document.getElementById('toast');
    if (toast) toast.textContent = '';
    const cfg = classifyNotice(clean, opts);
    const isPrint = opts?.category === 'print' || isPrintNotifText(clean, opts?.title || cfg.title);
    const isDeletePopup = /\b(deleted|removed|cancelled)\b/i.test(clean);
    // Only log Print status into Bell -> Print tab (do NOT clutter Bell with delete/routine UI popups; record changes use glPushRecordChange!)
    if (isPrint && !isDeletePopup) {
      window.glPushNotification({
        title: opts?.title || 'Printer & Print',
        message: clean,
        category: 'print',
        tone: cfg.tone,
        icon: '🖨️',
        route: opts?.route || ''
      });
    }
    if (cfg.tone === 'danger' || opts?.forceModal) {
      return window.glModalAlert(clean, opts);
    }
    window.glShowWebPopup(clean, isDeletePopup ? Object.assign({}, cfg, { icon: '🗑️', tone: 'warn' }) : cfg);
    return Promise.resolve();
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

  window._glOtpVerifiedCache = window._glOtpVerifiedCache || new Map();
  window.glRequireOtp = function (otpKey, actionLabel = 'Protected Action', recordSummary = '', opts = {}) {
    const cfg = typeof window.rgaGetAppConfig === 'function'
      ? window.rgaGetAppConfig()
      : ((typeof db !== 'undefined' && Array.isArray(db?.retailDocuments) ? db.retailDocuments : [])
          .find(d => d && (d.kind === 'retail-app-config' || d.type === 'retail-app-config')) || {});
    if (!cfg.otpMasterEnabled || !cfg[otpKey]) return Promise.resolve(true);
    const ctxRole = String((typeof goldleafContext !== 'undefined' && goldleafContext?.role) || window.goldleafContext?.role || '').toLowerCase();
    const isOwnerAdmin = !!((typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin) || window.goldleafContext?.is_super_admin || ctxRole === 'owner');
    if (isOwnerAdmin && !opts?.forcePrompt) return Promise.resolve(true);

    const cacheKey = opts?.cacheKey ? (otpKey + ':' + opts.cacheKey) : '';
    if (cacheKey && opts?.consumeCache) {
      const exp = window._glOtpVerifiedCache.get(cacheKey);
      if (exp && exp > Date.now()) {
        window._glOtpVerifiedCache.delete(cacheKey);
        return Promise.resolve(true);
      }
    }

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
    if (typeof window.glSyncBellBadge === 'function') window.glSyncBellBadge();
    if (typeof window.glPlayBubbleSound === 'function') window.glPlayBubbleSound('urgent');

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
      }, 500);

      const finish = (ok) => {
        if (finished) return;
        finished = true;
        clearInterval(pollTimer);
        window._glLocalOtpPendingIds.delete(req.id);
        document.removeEventListener('keydown', onKey);
        ov.remove();
        if (ok && cacheKey && opts?.markCache) {
          window._glOtpVerifiedCache.set(cacheKey, Date.now() + 20 * 60000);
        }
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
        const matchAnyPending = (db.retailDocuments || []).some(d => d && (d.kind === 'retail-otp-request' || d.type === 'retail-otp-request') && d.status === 'Pending' && d.otpKey === otpKey && String(d.otpCode || '').trim() === entered);
        if (entered === req.otpCode || matchAnyPending) {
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
        const ctxRole = String((typeof goldleafContext !== 'undefined' && goldleafContext?.role) || window.goldleafContext?.role || '').toLowerCase();
        const isOwnerAdmin = !!((typeof goldleafContext !== 'undefined' && goldleafContext?.is_super_admin) || window.goldleafContext?.is_super_admin || ctxRole === 'owner');
        if (!isOwnerAdmin && !window._glForceAdminOtpDemo) return;
        const myEmail = String(session?.user?.email || '').trim().toLowerCase();
        const pending = window.glOtpRequests().find(r =>
          r.status === 'Pending' &&
          !window._glLocalOtpPendingIds.has(r.id) &&
          !window._glShownAdminOtpIds.has(r.id) &&
          (!r.expiresAt || Date.parse(r.expiresAt) > Date.now()) &&
          (String(r.requestedBy || '').trim().toLowerCase() !== myEmail || window._glForceAdminOtpDemo)
        );
        if (pending) {
          try { window.glSyncBellBadge?.(); window.glPlayBubbleSound?.('urgent'); window.glNotifyDevice?.('🔐 Admin Approval Needed: ' + (pending.actionLabel || 'Action'), (pending.recordSummary || '') + ' · OTP: ' + (pending.otpCode || '')); } catch (_) {}
          window.glShowAdminOtpNotificationModal(pending);
        }
      } catch (_) {}
    }, 2500);
  }

  // Shared Per-Shop WhatsApp Module Gate, Unified Dispatcher & 4-Digit Verification
  window.glCanAccessWhatsApp = function () {
    try {
      return typeof window.glShopHasFeature === 'function' && window.glShopHasFeature('whatsapp') === true;
    } catch (_) {
      return false;
    }
  };
  window.glSyncWhatsappVisibility = function () {
    const allow = window.glCanAccessWhatsApp();
    document.querySelectorAll('.gl-icon-act.wa, .gl-wa-btn, [data-gl-wa-feature="1"]').forEach((el) => {
      el.hidden = !allow;
      el.style.display = allow ? '' : 'none';
    });
    if (!allow) {
      document.querySelectorAll('.gl-wa-badge').forEach((el) => {
        el.hidden = true;
      });
    }
  };
  window.glNormalizeWaPhone = function (raw) {
    const digits = String(raw || '').replace(/\D+/g, '');
    if (!digits) return { raw: '', local10: '', intl: '', valid: false };
    let local10 = digits;
    let intl = digits;
    if (digits.length === 10) {
      local10 = digits;
      intl = '91' + digits;
    } else if (digits.length === 12 && digits.startsWith('91')) {
      local10 = digits.slice(2);
      intl = digits;
    } else if (digits.length > 10) {
      local10 = digits.slice(-10);
      intl = digits;
    }
    return { raw: digits, local10, intl, valid: /^\d{11,15}$/.test(intl) };
  };
  window.GL_WA_PRESETS = {
    verify: [
      { id: 'classic', label: 'Classic Showroom', tpl: 'Greetings from {shop}! Your customer verification code is: *{code}*. Please share this 4-digit verification number with our showroom desk.' },
      { id: 'royal', label: 'Royal Heritage', tpl: '✨ Welcome to *{shop}* ✨\nDear {customer}, your showroom verification number is *{code}*.\nKindly share this 4-digit number at our billing counter.' },
      { id: 'compact', label: 'Compact Fast', tpl: '*{shop}* · Customer Verification No: *{code}* (Share at counter)' },
      { id: 'bilingual', label: 'Tamil + English', tpl: '*{shop}* நகை மாளிகைக்கு வரவேற்கிறோம்!\nஉங்கள் 4 இலக்க சரிபார்ப்பு எண்: *{code}*.\nKindly share *{code}* at our counter.' },
      { id: 'vip', label: 'VIP Greeting', tpl: '🙏 Namaste from *{shop}*!\nThank you for visiting us today. Your guest verification number is *{code}*.' }
    ],
    estimate: [
      { id: 'detailed', label: 'Detailed Estimate', tpl: '*{shop}*\n*ESTIMATE · {docNo}* ({date})\nCustomer: {customer}\nGold 22K: {goldRate}/g | Silver: {silverRate}/g\n────────────────\n{items}\n────────────────\n*Net Estimate: {total}*\nThank you for visiting {shop}!' },
      { id: 'short', label: 'Quick Summary', tpl: '*{shop}* — Estimate *{docNo}*\nDear {customer}, your jewellery estimate for *{itemsShort}* ({netWeight}) is *{total}*.\nValid till: {validUntil}. Thank you!' },
      { id: 'royal_est', label: 'Royal Quotation', tpl: '✨ *{shop}* ✨\nNamaste *{customer}*,\nHere is your jewellery quotation *{docNo}* ({date}):\n{items}\n💎 *Net Payable Estimate: {total}*\nWe look forward to serving you!' },
      { id: 'tamil_est', label: 'Tamil + English', tpl: '*{shop}*\nவணக்கம் *{customer}*, உங்கள் நகை எஸ்டிமேட் (*{docNo}*):\n{items}\n*மொத்த எஸ்டிமேட் தொகை: {total}*\nநன்றி! மீண்டும் வருக.' },
      { id: 'pdf_clean', label: 'Clean PDF Link', tpl: '*{shop}*\nDear {customer}, view & download your jewellery estimate *{docNo}* (*{total}*) PDF:\n{pdfLink}' }
    ],
    sale: [
      { id: 'std_sale', label: 'Standard Invoice', tpl: '*{shop}*\nSales Bill: *{docNo}* ({date})\nCustomer: {customer}\nItems: {itemsShort} ({netWeight})\n*Total: {total}* | Paid: {paid} | Balance: {balance}\nThank you for shopping at {shop}!' },
      { id: 'royal_sale', label: 'Royal Thank-You', tpl: '✨ Thank you for choosing *{shop}*! ✨\nDear *{customer}*, your invoice *{docNo}* for *{itemsShort}* ({netWeight}) of *{total}* is confirmed.\nPaid: {paid} · Balance: {balance}\nVisit us again!' },
      { id: 'compact_sale', label: 'Compact Receipt', tpl: '*{shop}* · Bill *{docNo}*\n{customer} · {itemsShort} ({netWeight}) · *{total}* (Paid: {paid})' },
      { id: 'tamil_sale', label: 'Tamil + English', tpl: '*{shop}*\nவணக்கம் *{customer}*, உங்கள் விற்பனை பில் *{docNo}* ({itemsShort} · {netWeight})\n*மொத்தம்: {total}* | செலுத்தியது: {paid} | மீதம்: {balance}\nமிக்க நன்றி!' }
    ],
    chit: [
      { id: 'std_chit', label: 'Standard Chit', tpl: '*{shop} · CHIT UPDATE*\nCustomer: {customer}\nPassbook: *{docNo}* ({scheme})\nAmount: *{paid}* | Total Saved: *{total}* ({netWeight})\nThank you!' },
      { id: 'tamil_chit', label: 'Tamil + English', tpl: '*{shop} · சிறுசேமிப்பு திட்டம்*\nவணக்கம் *{customer}*, பாஸ்புக் *{docNo}* தவணை *{paid}* பெறப்பட்டது.\nமொத்த சேமிப்பு: *{total}* ({netWeight}). நன்றி!' },
      { id: 'compact_chit', label: 'Compact Alert', tpl: '*{shop}* · Chit *{docNo}*: Received *{paid}*. Total Saved: *{total}* ({netWeight}).' }
    ]
  };
  window.GL_WA_DEFAULT_TEMPLATES = {
    verify: window.GL_WA_PRESETS.verify[0].tpl,
    estimate: '',
    sale: window.GL_WA_PRESETS.sale[0].tpl,
    chit: window.GL_WA_PRESETS.chit[0].tpl
  };
  window.glFormatWaTemplate = function (kind, vars = {}, rawTemplateOverride = '') {
    const cfg = typeof window.rgaGetAppConfig === 'function' ? (window.rgaGetAppConfig() || {}) : {};
    const cfgKey = kind === 'verify' ? 'waTplVerify' : kind === 'estimate' ? 'waTplEstimate' : kind === 'sale' ? 'waTplSale' : 'waTplChit';
    let tpl = String(rawTemplateOverride || cfg[cfgKey] || window.GL_WA_DEFAULT_TEMPLATES[kind] || '').trim();
    if (!tpl) return '';
    const shop = String(vars.shop || (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || (typeof db !== 'undefined' && db?.shopName) || 'Goldleaf Jewellery').trim();
    const activeSlot = cfg.waActiveSenderSlot === 'secondary' && String(cfg.waSenderPhone2 || '').replace(/\D+/g, '').length >= 10 ? 'secondary' : 'primary';
    const rawSenderDigits = String((activeSlot === 'secondary' ? cfg.waSenderPhone2 : cfg.waSenderPhone) || (typeof db !== 'undefined' && db?.shopPhone) || (typeof goldleafContext !== 'undefined' && goldleafContext?.phone) || '').replace(/\D+/g, '').slice(-10);
    const defaultSenderPhone = rawSenderDigits.length === 10 ? ('+91 ' + rawSenderDigits) : '';
    const map = Object.assign({
      shop,
      senderPhone: defaultSenderPhone,
      customer: 'Customer',
      phone: '',
      code: '',
      docNo: '',
      date: new Date().toLocaleDateString('en-IN'),
      validUntil: '',
      items: '',
      itemsShort: 'Jewellery',
      netWeight: '',
      total: '',
      paid: '₹ 0.00',
      balance: '₹ 0.00',
      goldRate: '—',
      silverRate: '—',
      scheme: 'Gold Plan',
      pdfLink: ''
    }, vars || {}, { shop });
    if (!map.senderPhone && defaultSenderPhone) map.senderPhone = defaultSenderPhone;
    let out = tpl.replace(/\{(shop|senderPhone|customer|phone|code|docNo|date|validUntil|items|itemsShort|netWeight|total|paid|balance|goldRate|silverRate|scheme|pdfLink)\}/g, (_, k) => String(map[k] ?? ''));
    if (kind === 'verify' && map.code && !out.includes(String(map.code))) {
      out += ' *' + String(map.code) + '*';
    }
    out = out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return out;
  };
  window.glSetWaLaunchMode = function (mode) {
    const clean = mode === 'app' ? 'app' : 'web';
    try {
      localStorage.setItem('gl_wa_launch_mode', clean);
      if (clean === 'app') localStorage.setItem('gl_wa_desktop_choice', 'app');
      else if (localStorage.getItem('gl_wa_desktop_choice') === 'app') localStorage.removeItem('gl_wa_desktop_choice');
    } catch (_) {}
    return clean;
  };
  window.glGetWaDispatchMode = function () {
    const cfg = typeof window.rgaGetAppConfig === 'function' ? (window.rgaGetAppConfig() || {}) : {};
    const hasWebhook = !!(cfg.waSenderUrl && /^https?:\/\//i.test(String(cfg.waSenderUrl).trim()));
    const hasMetaCloud = !!(String(cfg.waCloudPhoneId || '').trim() && String(cfg.waCloudToken || '').trim());
    const ua = navigator.userAgent || '';
    const isApkUa = /GoldleafAPK\/|; wv\)/i.test(ua);
    const isMobileUa = isApkUa || /Android|iPhone|iPad|Mobile/i.test(ua);
    let savedLaunch = '';
    try { savedLaunch = localStorage.getItem('gl_wa_launch_mode') || ''; } catch (_) {}
    const launchMode = (cfg.waLaunchMode === 'app' || savedLaunch === 'app') ? 'app' : 'web';
    const activeSlot = cfg.waActiveSenderSlot === 'secondary' && String(cfg.waSenderPhone2 || '').replace(/\D+/g, '').length >= 10 ? 'secondary' : 'primary';
    const senderDigits = String((activeSlot === 'secondary' ? cfg.waSenderPhone2 : cfg.waSenderPhone) || (typeof db !== 'undefined' && db?.shopPhone) || (typeof goldleafContext !== 'undefined' && goldleafContext?.phone) || '').replace(/\D+/g, '').slice(-10);
    const senderLabel = String((activeSlot === 'secondary' ? cfg.waSenderLabel2 : cfg.waSenderLabel) || (activeSlot === 'secondary' ? 'Counter 2' : 'Main Showroom')).trim();
    return {
      cfg,
      hasWebhook,
      hasMetaCloud,
      apiConfigured: hasWebhook || hasMetaCloud,
      isApkUa,
      isMobileUa,
      launchMode,
      quickAction: cfg.waQuickAction || 'ask',
      senderPhone: senderDigits,
      senderFormatted: senderDigits.length === 10 ? ('+91 ' + senderDigits) : '',
      senderLabel,
      activeSlot,
      modeLabel: hasWebhook
        ? 'Automatic · Custom WhatsApp Sender API'
        : (hasMetaCloud
          ? 'Automatic · Meta WhatsApp Cloud API'
          : (isMobileUa ? 'Instant Native WhatsApp App' : (launchMode === 'app' ? 'Instant WhatsApp Desktop App (whatsapp://)' : 'WhatsApp Web (Warm Tab Reuse)')))
    };
  };
  async function glFetchWithTimeout(url, options = {}, timeoutMs = 4200) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, timeoutMs) : null;
    try {
      return await fetch(url, ctrl ? Object.assign({}, options, { signal: ctrl.signal }) : options);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  window.glOpenSingleWhatsappTab = function (waUrl, intlPhone = '', fullText = '', preWin = null) {
    const cleanUrl = String(waUrl || 'https://web.whatsapp.com/').trim();
    const digits = String(intlPhone || '').replace(/\D+/g, '');
    const msgText = String(fullText || '');
    try {
      // 1. Native Goldleaf Secure Windows App: built-in Single-Tab Zero-Reload WebView2 companion!
      if (window.GoldleafSecurity && typeof window.GoldleafSecurity.openSingleWhatsApp === 'function') {
        if (window.GoldleafSecurity.openSingleWhatsApp(digits, msgText, cleanUrl)) {
          try { if (preWin && !preWin.closed) preWin.close(); } catch (_) {}
          return { ok: true, method: 'native-single-tab' };
        }
      }
      // 2. Goldleaf Chrome/Edge Single-Tab Extension: reuses already-open web.whatsapp.com tab in Chrome with ZERO reload!
      if (document.documentElement?.dataset?.glWaSingleTabExt === '1') {
        try { if (preWin && !preWin.closed) preWin.close(); } catch (_) {}
        window.postMessage({ type: 'GL_WA_SINGLE_TAB_SEND', phone: digits, text: msgText, url: cleanUrl }, '*');
        return { ok: true, method: 'chrome-ext-single-tab' };
      }
      // 3. Desktop browser: Chrome blocks web pages from reaching a WhatsApp Web tab the user opened,
      //    so reuse is only possible via WhatsApp Desktop App (whatsapp://) or the Chrome bridge.
      const uaNow = navigator.userAgent || '';
      const isDesktopBrowser = !/Android|iPhone|iPad|Mobile|GoldleafAPK|; wv\)/i.test(uaNow);
      if (isDesktopBrowser) {
        let choice = '';
        try { choice = localStorage.getItem('gl_wa_desktop_choice') || ''; } catch (_) {}
        const appUrl = 'whatsapp://send?' + (digits ? ('phone=' + digits + '&') : '') + 'text=' + encodeURIComponent(msgText);
        const openApp = () => {
          try { if (preWin && !preWin.closed) preWin.close(); } catch (_) {}
          const a = document.createElement('a');
          a.href = appUrl;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => a.remove(), 250);
        };
        if (choice === 'app') {
          openApp();
          return { ok: true, method: 'desktop-app' };
        }
        if (choice !== 'tab') {
          try { if (preWin && !preWin.closed) preWin.close(); } catch (_) {}
          document.getElementById('glWaDesktopChoice')?.remove();
          const extHref = 'https://github.com/gengadharan28-collab/goldleaf-jewellery-ledger/raw/main/Goldleaf-WhatsApp-Single-Tab-Chrome-Extension.zip';
          const box = document.createElement('div');
          box.id = 'glWaDesktopChoice';
          box.style.cssText = 'position:fixed;inset:0;z-index:2147483600;display:grid;place-items:center;padding:16px;background:rgba(0,0,0,.45)';
          box.innerHTML = '<div style="width:min(400px,100%);background:#fff;color:#13251c;border-radius:14px;border:2px solid #16a34a;padding:18px;font-family:system-ui,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.4)">'
            + '<div style="font-size:15px;font-weight:800;margin-bottom:6px">Send WhatsApp without new tabs</div>'
            + '<div style="font-size:12.5px;line-height:1.45;color:#475569;margin-bottom:12px">Chrome does not let websites use a WhatsApp Web tab you already opened. Choose how to send (saved for next time):</div>'
            + '<button type="button" data-c="app" style="width:100%;min-height:42px;margin-bottom:8px;border-radius:10px;border:0;background:#15803d;color:#fff;font-weight:800;cursor:pointer">Use WhatsApp Desktop App (recommended)</button>'
            + '<a href="' + extHref + '" data-c="ext" style="display:flex;align-items:center;justify-content:center;min-height:40px;margin-bottom:8px;border-radius:10px;border:1.5px solid #16a34a;color:#15803d;font-weight:750;text-decoration:none">Install Chrome Single-Tab Bridge (.zip)</a>'
            + '<button type="button" data-c="tab" style="width:100%;min-height:38px;border-radius:10px;border:1px solid #cbd5e1;background:transparent;color:#334155;font-weight:650;cursor:pointer">Continue in a browser tab</button>'
            + '</div>';
          box.addEventListener('click', ev => {
            const c = ev.target?.closest?.('[data-c]')?.dataset?.c;
            if (ev.target === box) { box.remove(); return; }
            if (!c) return;
            if (c === 'ext') { setTimeout(() => box.remove(), 50); return; }
            ev.preventDefault();
            box.remove();
            try { localStorage.setItem('gl_wa_desktop_choice', c); } catch (_) {}
            if (c === 'app') { window.glSetWaLaunchMode?.('app'); openApp(); }
            else { window.glOpenSingleWhatsappTab(cleanUrl, digits, msgText, null); }
          });
          document.body.appendChild(box);
          return { ok: true, method: 'desktop-choice' };
        }
      }
      // 4. Persistent single window reference + unified target name 'gl_whatsapp_web' (no noopener, no _blank)
      if (preWin && !preWin.closed) {
        preWin.location.href = cleanUrl;
        try { preWin.focus(); } catch (_) {}
        window._glSingleWaTabRef = preWin;
        return { ok: true, method: 'prewin-reuse' };
      }
      if (window._glSingleWaTabRef && !window._glSingleWaTabRef.closed) {
        try {
          window._glSingleWaTabRef.location.href = cleanUrl;
          window._glSingleWaTabRef.focus();
          return { ok: true, method: 'handle-reuse' };
        } catch (_) {}
      }
      const w = window.open(cleanUrl, 'gl_whatsapp_web');
      if (w) {
        window._glSingleWaTabRef = w;
        try { w.focus(); } catch (_) {}
      }
      return { ok: true, method: 'named-single-tab' };
    } catch (_) {
      return { ok: false, method: 'error' };
    }
  };

  window.glSendWhatsAppMessage = async function (opts = {}) {
    const preWin = opts.waWin || null;
    if (!window.glCanAccessWhatsApp()) {
      try { if (preWin && !preWin.closed) preWin.close(); } catch (_) {}
      const lockedMsg = '🔒 WhatsApp Module is not enabled for this shop. Ask Super Admin to enable WhatsApp Integration under Super Admin → Shops & access.';
      if (typeof say === 'function') say(lockedMsg, { forceModal: true, tone: 'warn', title: 'WhatsApp Module Locked' });
      else alert(lockedMsg);
      return { ok: false, blocked: true, autoSent: false };
    }
    const mode = window.glGetWaDispatchMode();
    const cfg = mode.cfg;
    const norm = window.glNormalizeWaPhone(opts.phone);
    const shopName = String(opts.shopName || (typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || (typeof db !== 'undefined' && db?.shopName) || 'Goldleaf Jewellery').trim();
    const text = String(opts.text || '').trim();
    const docUrl = String(opts.documentUrl || '').trim();
    const filename = String(opts.filename || '').trim();
    const fullText = docUrl && !text.includes(docUrl) ? ((text ? text + '\n' : '') + docUrl) : text;

    let autoSent = false;
    let dispatchMode = mode.modeLabel;
    if (norm.valid && mode.hasWebhook) {
      try {
        const res = await glFetchWithTimeout(String(cfg.waSenderUrl).trim(), {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/json' }, cfg.waCloudToken ? { 'Authorization': 'Bearer ' + String(cfg.waCloudToken).trim() } : {}),
          body: JSON.stringify(Object.assign({ from: mode.senderPhone ? ('91' + mode.senderPhone) : '', fromLabel: mode.senderLabel || '', to: norm.intl, phone: norm.local10 || norm.intl, shopName, message: fullText }, opts.code ? { code: String(opts.code) } : {}, docUrl ? { documentUrl: docUrl, filename } : {}))
        }, 4200);
        if (res && res.ok) {
          autoSent = true;
          dispatchMode = 'Sent directly via configured WhatsApp Sender API';
        }
      } catch (_) {}
    } else if (norm.valid && mode.hasMetaCloud) {
      const apiUrl = 'https://graph.facebook.com/v20.0/' + encodeURIComponent(String(cfg.waCloudPhoneId).trim()) + '/messages';
      const headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + String(cfg.waCloudToken).trim() };
      try {
        let res = null;
        if (docUrl) {
          res = await glFetchWithTimeout(apiUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({ messaging_product: 'whatsapp', to: norm.intl, type: 'document', document: { link: docUrl, filename: filename || 'Document.pdf', caption: text || shopName } })
          }, 4200);
        }
        if (!res || !res.ok) {
          res = await glFetchWithTimeout(apiUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({ messaging_product: 'whatsapp', to: norm.intl, type: 'text', text: { body: fullText } })
          }, 4200);
        }
        if (res && res.ok) {
          autoSent = true;
          dispatchMode = 'Sent automatically via Meta WhatsApp Cloud API';
        }
      } catch (_) {}
    }

    if (autoSent) {
      try { if (preWin && !preWin.closed) preWin.close(); } catch (_) {}
      if (opts.successToast !== false) {
        window.glShowWebPopup?.(opts.successToast || ('✓ WhatsApp sent to +' + norm.intl + '.'), { tone: 'ok', icon: '💬', title: 'WhatsApp Sent' });
      }
      return { ok: true, autoSent: true, dispatchMode, phone: norm.intl };
    }

    const useAppProtocol = !mode.isMobileUa && mode.launchMode === 'app';
    let waUrl = '';
    if (useAppProtocol) {
      waUrl = 'whatsapp://send?' + (norm.intl ? ('phone=' + norm.intl + '&') : '') + 'text=' + encodeURIComponent(fullText);
    } else if (mode.isMobileUa) {
      waUrl = norm.intl
        ? ('https://wa.me/' + norm.intl + '?text=' + encodeURIComponent(fullText))
        : ('https://wa.me/?text=' + encodeURIComponent(fullText));
    } else {
      waUrl = norm.intl
        ? ('https://web.whatsapp.com/send?phone=' + norm.intl + '&text=' + encodeURIComponent(fullText))
        : ('https://web.whatsapp.com/send?text=' + encodeURIComponent(fullText));
    }
    let openMethod = '';
    if (opts.autoOpenChat !== false) {
      try {
        if (mode.isApkUa) {
          window.location.href = waUrl;
          openMethod = 'apk';
        } else if (useAppProtocol) {
          const a = document.createElement('a');
          a.href = waUrl;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => a.remove(), 250);
          openMethod = 'app';
        } else {
          const res = window.glOpenSingleWhatsappTab(waUrl, norm.intl, fullText, preWin);
          openMethod = res?.method || '';
        }
      } catch (_) {}
    }
    const isBridgeAutoSend = openMethod === 'native-single-tab' || openMethod === 'chrome-ext-single-tab';
    if (opts.successToast !== false) {
      const msg = isBridgeAutoSend
        ? ('✓ Opening WhatsApp & auto-sending to +' + (norm.intl || '') + '…')
        : (opts.fallbackToast || opts.successToast || 'WhatsApp opened — tap Send.');
      window.glShowWebPopup?.(msg, { tone: isBridgeAutoSend ? 'ok' : 'info', icon: '💬', title: isBridgeAutoSend ? 'WhatsApp Auto-Send' : 'WhatsApp Ready' });
    }
    return { ok: true, autoSent: isBridgeAutoSend, dispatchMode: mode.modeLabel, waUrl, phone: norm.intl, openMethod };
  };

  window._glWaVerifyMap = window._glWaVerifyMap || {};
  function glResolveWaScope(scopeKey, inputSelector) {
    const inp = typeof inputSelector === 'string'
      ? document.querySelector(inputSelector)
      : (inputSelector && typeof inputSelector === 'object' ? inputSelector : null);
    return { inp, key: String(scopeKey || 'default') };
  }
  window.glWaSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.8 14.07c-.24.68-1.41 1.3-1.95 1.38-.51.08-1.16.11-1.87-.12-.43-.14-.99-.32-1.7-.63-2.99-1.29-4.94-4.32-5.09-4.52-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.19 1.04-2.49.27-.3.59-.38.79-.38.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.82 2.02.9 2.17.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.6.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.02.97.3.15.49.22.56.34.07.12.07.7-.17 1.38z"/></svg>';

  window.glRenderWaBadgeState = function (scopeKey, digits, verified) {
    const btn = document.getElementById('glWaBtn_' + scopeKey);
    const badge = document.getElementById('glWaBadge_' + scopeKey);
    if (btn) {
      btn.classList.toggle('is-verified', !!verified);
      btn.title = verified ? ('WhatsApp verified (' + digits + ')') : 'Send 4-digit WhatsApp verification code';
    }
    if (badge) {
      badge.hidden = !verified;
      badge.textContent = verified ? '✓ Verified' : '';
    }
  };

  window.glOnWaPhoneEdit = function (scopeKey, inputEl) {
    if (!inputEl) return;
    const clean = String(inputEl.value || '').replace(/\D+/g, '').slice(0, 10);
    if (inputEl.value !== clean) inputEl.value = clean;
    const st = window._glWaVerifyMap[scopeKey];
    const verified = !!(st && st.verified && st.phone === clean && clean.length === 10);
    window.glRenderWaBadgeState(scopeKey, clean, verified);
  };

  window.glSeedCustomerWaVerified = function (scopeKey, phone, verified) {
    const clean = String(phone || '').replace(/\D+/g, '').slice(0, 10);
    if (verified && clean.length === 10) {
      window._glWaVerifyMap[scopeKey] = { code: '', phone: clean, verified: true, verifiedAt: new Date().toISOString() };
    }
    setTimeout(() => window.glRenderWaBadgeState(scopeKey, clean, !!(verified && clean.length === 10)), 0);
  };

  window.glReadCustomerWaVerified = function (scopeKey, phone) {
    const clean = String(phone || '').replace(/\D+/g, '').slice(0, 10);
    const st = window._glWaVerifyMap[scopeKey];
    if (st && st.verified && st.phone === clean && clean.length === 10) {
      return { whatsappVerified: true, whatsappVerifiedPhone: clean, whatsappVerifiedAt: st.verifiedAt || new Date().toISOString() };
    }
    return null;
  };

  window.glWaInlineBtnHtml = function (scopeKey, inputSelector, phoneInitial, verifiedInitial) {
    if (!window.glCanAccessWhatsApp()) return '';
    injectModalStyles();
    const k = String(scopeKey || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
    const clean = String(phoneInitial || '').replace(/\D+/g, '').slice(0, 10);
    const ver = !!(verifiedInitial && clean.length === 10);
    if (ver) window.glSeedCustomerWaVerified(k, clean, true);
    return '<button type="button" id="glWaBtn_' + k + '" class="gl-wa-btn' + (ver ? ' is-verified' : '') + '" title="' + (ver ? ('WhatsApp verified (' + clean + ')') : 'Send 4-digit WhatsApp verification code') + '" aria-label="Verify WhatsApp Number" onclick="window.glTriggerCustomerWaVerify&&glTriggerCustomerWaVerify(\'' + k + '\',\'' + glEsc(inputSelector) + '\')">' + window.glWaSvg + '</button><span id="glWaBadge_' + k + '" class="gl-wa-badge"' + (ver ? '' : ' hidden') + '>' + (ver ? '✓ Verified' : '') + '</span>';
  };
  window.glTriggerCustomerWaVerify = async function (scopeKey, inputSelector, onVerified) {
    if (!window.glCanAccessWhatsApp()) {
      const msg = '🔒 WhatsApp Module is not enabled for this shop. Ask Super Admin to enable WhatsApp Integration.';
      window.glModalSay?.(msg) || alert(msg);
      return false;
    }
    const { inp, key } = glResolveWaScope(scopeKey, inputSelector);
    const digits = String(inp?.value || '').replace(/\D+/g, '').slice(0, 10);
    if (digits.length !== 10) {
      window.glModalSay?.('Enter an exact 10-digit mobile number first before verifying via WhatsApp.') || alert('Enter a 10-digit mobile number first.');
      inp?.focus?.();
      return false;
    }
    const shopName = String((typeof goldleafContext !== 'undefined' && goldleafContext?.shop_name) || (typeof db !== 'undefined' && db?.shopName) || 'Goldleaf Jewellery').trim();
    const custNameGuess = String(document.querySelector('#rbAddCustomerForm input[name="name"]')?.value || document.querySelector('#app form input[name="name"]')?.value || 'Customer').trim() || 'Customer';
    const code = String(Math.floor(1000 + Math.random() * 9000));
    window._glWaVerifyMap[key] = { code, phone: digits, verified: false, sentAt: new Date().toISOString(), autoSent: false };

    const msg = window.glFormatWaTemplate('verify', { shop: shopName, code, customer: custNameGuess, phone: '+91 ' + digits })
      || `Greetings from ${shopName}! Your customer verification code is: *${code}*. Please share this 4-digit verification number with our showroom desk.`;

    // Render verification modal synchronously in 0ms so counter staff never waits on network latency!
    injectModalStyles();
    document.getElementById('glWaVerifyCodeModal')?.remove();
    const isDark = document.documentElement.dataset.theme === 'dark';
    const preMode = window.glGetWaDispatchMode();
    const ov = document.createElement('div');
    ov.id = 'glWaVerifyCodeModal';
    ov.className = 'gl-u-backdrop';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<form id="glWaVerifyForm" style="background:' + (isDark ? '#18221d' : '#fff') + ';color:' + (isDark ? '#f3efe6' : '#13251c') + ';padding:20px 18px;border-radius:16px;border:2px solid #16a34a;width:min(365px,100%);box-shadow:0 22px 54px rgba(0,0,0,.45)">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">'
      + '<div style="display:flex;align-items:center;gap:8px"><span style="width:32px;height:32px;border-radius:9px;background:#dcfce7;color:#15803d;display:grid;place-items:center">' + window.glWaSvg + '</span><div><div style="font-size:14px;font-weight:800">Verify WhatsApp · +91 ' + glEsc(digits) + '</div><div style="font-size:11px;color:#15803d;font-weight:650">' + glEsc(shopName) + '</div></div></div>'
      + '<button type="button" onclick="document.getElementById(\'glWaVerifyCodeModal\')?.remove()" style="border:0;background:transparent;font-size:18px;cursor:pointer;color:inherit;padding:4px 8px">×</button>'
      + '</div>'
      + '<div id="glWaDispatchBanner" style="font-size:11.5px;padding:7px 9px;border-radius:8px;background:' + (preMode.apiConfigured ? '#eff6ff' : '#fffbeb') + ';color:' + (preMode.apiConfigured ? '#1e40af' : '#92400e') + ';border:1px solid ' + (preMode.apiConfigured ? '#bfdbfe' : '#fde68a') + ';margin-bottom:10px">'
      + (preMode.apiConfigured ? '⚡ <b>Sending 4-digit code instantly via API…</b>' : '📲 <b>WhatsApp chat opened with +91 ' + glEsc(digits) + '.</b> Press Send in WhatsApp, then enter the 4-digit code customer gives you:')
      + '</div>'
      + '<label style="display:block;font-size:11.5px;font-weight:750;margin-bottom:4px">Enter Customer 4-Digit Verification Code *</label>'
      + '<input id="glWaCodeInput" name="code" type="tel" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required placeholder="••••" autocomplete="off" oninput="this.value=this.value.replace(/\\D+/g,\'\').slice(0,4)" style="width:100%;box-sizing:border-box;text-align:center;font-size:24px;font-weight:800;letter-spacing:10px;padding:10px;border:2px solid #16a34a;border-radius:10px;background:' + (isDark ? '#111915' : '#f8fff9') + ';color:inherit;margin-bottom:6px">'
      + '<div id="glWaVerifyErr" style="color:#dc2626;font-size:11.5px;font-weight:650;min-height:16px;margin-bottom:8px"></div>'
      + '<div style="display:flex;gap:8px">'
      + '<button type="submit" style="flex:1;min-height:40px;border-radius:10px;background:#15803d;color:#fff;font-weight:800;border:0;cursor:pointer">✓ Verify Number</button>'
      + '<button type="button" id="glWaResendBtn" style="min-height:40px;padding:0 12px;border-radius:10px;border:1px solid var(--line,#cbd5e1);background:transparent;color:inherit;font-weight:650;cursor:pointer">Resend</button>'
      + '</div>'
      + '</form>';
    document.body.appendChild(ov);
    ov.querySelector('#glWaResendBtn')?.addEventListener('click', () => {
      window.glTriggerCustomerWaVerify(key, typeof inputSelector === 'string' ? inputSelector : { value: digits }, onVerified);
    });
    const f = ov.querySelector('#glWaVerifyForm');
    const codeInp = ov.querySelector('#glWaCodeInput');
    const errEl = ov.querySelector('#glWaVerifyErr');
    const bannerEl = ov.querySelector('#glWaDispatchBanner');
    requestAnimationFrame(() => codeInp?.focus());
    f.onsubmit = function (ev) {
      ev.preventDefault();
      const entered = String(codeInp.value || '').replace(/\D+/g, '').trim();
      const st = window._glWaVerifyMap[key];
      if (!st || entered !== st.code) {
        errEl.textContent = 'Incorrect 4-digit code. Please ask the customer again.';
        codeInp.value = '';
        codeInp.focus();
        return;
      }
      st.verified = true;
      st.verifiedAt = new Date().toISOString();
      window.glRenderWaBadgeState(key, digits, true);
      ov.remove();
      if (typeof onVerified === 'function') try { onVerified({ phone: digits, verifiedAt: st.verifiedAt }); } catch (_) {}
      window.glShowWebPopup?.('Customer WhatsApp (' + digits + ') verified cleanly.', { tone: 'ok', icon: '✓', title: 'Verified' });
    };

    const sent = await window.glSendWhatsAppMessage({ phone: digits, text: msg, code, shopName, successToast: false });
    if (sent?.blocked) { ov.remove(); return false; }
    const autoSent = !!sent?.autoSent;
    const dispatchMode = String(sent?.dispatchMode || 'WhatsApp Web / App Chat Pre-filled');
    if (window._glWaVerifyMap[key]) window._glWaVerifyMap[key].autoSent = autoSent;
    if (bannerEl && bannerEl.isConnected) {
      bannerEl.style.background = autoSent ? '#f0fdf4' : '#fffbeb';
      bannerEl.style.color = autoSent ? '#166534' : '#92400e';
      bannerEl.style.borderColor = autoSent ? '#86efac' : '#fde68a';
      bannerEl.innerHTML = autoSent
        ? ('✅ <b>' + glEsc(dispatchMode) + '.</b> Ask customer for the 4-digit code sent from your business number.')
        : ('📲 <b>WhatsApp chat opened with +91 ' + glEsc(digits) + '.</b> Press Send in WhatsApp Web/App, then enter the 4-digit code customer gives you:');
    }
    return true;
  };
})();
