/* Goldleaf ERP · Vue 3 + View Transitions Level 2 Smooth Refresh, Zero-CLS Pre-Paint & Universal Sub-View Engine (v2.25.0) */
(function () {
  if (window.__glVueShellLoaded) return;
  window.__glVueShellLoaded = true;

  const VueRef = window.Vue || null;
  const ROUTE_SESSION_KEY = 'gl_active_route_v1';

  // 1. Inject Modern View Transitions Level 2 + GPU-Composited Directional Sub-View & Button Styles
  (function injectSmoothEngineStyles() {
    if (document.getElementById('glSmoothEngineStyles')) return;
    const st = document.createElement('style');
    st.id = 'glSmoothEngineStyles';
    st.textContent = `
      @view-transition { navigation: auto; }
      @keyframes glVtOut { from { opacity: 1; } to { opacity: 0; } }
      @keyframes glVtIn { from { opacity: 0; } to { opacity: 1; } }
      ::view-transition-old(root) { animation: 120ms cubic-bezier(0.4, 0, 1, 1) both glVtOut; }
      ::view-transition-new(root) { animation: 165ms cubic-bezier(0, 0, 0.2, 1) both glVtIn; }
      @media screen and (min-width: 761px) {
        .side { view-transition-name: gl-sidebar; }
      }
      #erpWorkbar { view-transition-name: gl-workbar; }
      ::view-transition-old(gl-sidebar),
      ::view-transition-new(gl-sidebar),
      ::view-transition-old(gl-workbar),
      ::view-transition-new(gl-workbar) {
        animation-duration: 90ms;
      }

      @keyframes glPageSmoothEnter {
        from { opacity: 0.94; transform: translate3d(0, 4px, 0); }
        to { opacity: 1; transform: translate3d(0, 0, 0); }
      }
      @keyframes glSubEnterRight {
        from { opacity: 0.93; transform: translate3d(8px, 0, 0); }
        to { opacity: 1; transform: translate3d(0, 0, 0); }
      }
      @keyframes glSubEnterLeft {
        from { opacity: 0.93; transform: translate3d(-8px, 0, 0); }
        to { opacity: 1; transform: translate3d(0, 0, 0); }
      }
      @keyframes glSubEnterFade {
        from { opacity: 0.94; transform: translate3d(0, 3px, 0); }
        to { opacity: 1; transform: translate3d(0, 0, 0); }
      }

      html:not(.gl-no-boot-anim) .gl-page-enter {
        animation: glPageSmoothEnter 150ms cubic-bezier(0.22, 1, 0.36, 1) both;
        will-change: transform, opacity;
      }
      html:not(.gl-no-boot-anim) .gl-sub-enter-right {
        animation: glSubEnterRight 155ms cubic-bezier(0.22, 1, 0.36, 1) both;
        will-change: transform, opacity;
      }
      html:not(.gl-no-boot-anim) .gl-sub-enter-left {
        animation: glSubEnterLeft 155ms cubic-bezier(0.22, 1, 0.36, 1) both;
        will-change: transform, opacity;
      }
      html:not(.gl-no-boot-anim) .gl-sub-enter-fade {
        animation: glSubEnterFade 145ms cubic-bezier(0.22, 1, 0.36, 1) both;
        will-change: transform, opacity;
      }

      /* Smooth tactile transitions on all module sub-tabs, nav items & toolbar buttons */
      .rb-tabs button,
      .rc-tabs button,
      .rc-subtabs button,
      #nav button,
      .erp-icon-button,
      .rga-nav button,
      .rv-tab,
      .rar-nav-btn {
        transition: background-color 140ms cubic-bezier(0.22, 1, 0.36, 1),
                    color 140ms cubic-bezier(0.22, 1, 0.36, 1),
                    border-color 140ms cubic-bezier(0.22, 1, 0.36, 1),
                    box-shadow 140ms cubic-bezier(0.22, 1, 0.36, 1),
                    transform 100ms ease !important;
      }
      html.gl-no-boot-anim *,
      html.gl-no-boot-anim *::before,
      html.gl-no-boot-anim *::after {
        animation: none !important;
        transition: none !important;
      }
      @media (prefers-reduced-motion: reduce) {
        ::view-transition-old(root),
        ::view-transition-new(root),
        .gl-page-enter,
        .gl-sub-enter-right,
        .gl-sub-enter-left,
        .gl-sub-enter-fade {
          animation: none !important;
        }
      }
    `;
    document.head.appendChild(st);
  })();

  // 2. Synchronous Pre-Paint SVG Decorator (matches Angular 22 ng-engine 1-to-1 so Frame 1 has 0.000 CLS even before ES module load)
  const NG_ICO = {
    qr: '<svg class="gl-ng-ico gl-ng-ico-qr" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><rect x="7" y="7" width="4" height="4" rx=".5"/><rect x="13" y="7" width="4" height="4" rx=".5"/><rect x="7" y="13" width="4" height="4" rx=".5"/><path d="M13 13h2v2h-2zM15 15h2v2h-2z"/></svg>',
    plus: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
    save: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
    print: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    pdf: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    whatsapp: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    edit: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    search: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    user: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    gold: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 18 3 22 9 12 22 2 9"/><line x1="2" y1="9" x2="22" y2="9"/></svg>',
    tag: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
    receipt: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>',
    returnIco: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
    wallet: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    calendar: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    shield: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    chart: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    eye: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    home: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
    settings: '<svg class="gl-ng-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
  };
  const LEADING_SYM_RE = /^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}＋−✕×✓✎💾📄📲⚡🪙💰🏷▣⌕⌂♙↙▤◷◈⚙◇↪⚖⚖️🧾📒📊👤🔐📅]/u;

  function pickNgIconKey(text, extra) {
    const r = (text + ' ' + (extra || '')).toLowerCase();
    return /qr|barcode|scan tag|scan qr|camera scan/.test(r) ? 'qr'
      : /whatsapp|\bwa\b/.test(r) ? 'whatsapp'
      : /80mm|58mm|print|thermal|slip|passbook/.test(r) ? 'print'
      : /pdf|a4|a5|export|csv|excel|download/.test(r) ? 'pdf'
      : /delete|remove|trash/.test(r) ? 'trash'
      : /\bedit\b|modify/.test(r) ? 'edit'
      : /return|refund|reverse/.test(r) ? 'returnIco'
      : /save|apply|submit|confirm|settle|update|convert/.test(r) ? 'save'
      : /\badd\b|\bnew\b|create|register a /.test(r) ? 'plus'
      : /search|filter|browse|find|lookup/.test(r) ? 'search'
      : /view|preview|inspect|details|history/.test(r) ? 'eye'
      : /old gold|rate|purity|karat|24k|22k|metal|diamond|silver|gold sold|gold taken|pure gold/.test(r) ? 'gold'
      : /loan|pledge|auction|access|security|super admin|permission/.test(r) ? 'shield'
      : /chit|scheme|instalment|due|maturity|date|period|monthly/.test(r) ? 'calendar'
      : /tag|stock|lot|huid|product|ornament|packet|inventory|pieces/.test(r) ? 'tag'
      : /payment|receipt|collect|cash|cheque|gpay|upi|advance|split|bank/.test(r) ? 'wallet'
      : /customer|party|parties|nominee|member|supplier|user|seat/.test(r) ? 'user'
      : /sale|bill|invoice|quotation|estimate/.test(r) ? 'receipt'
      : /ledger|summary|report|balance|total|owing|account|day book|profit/.test(r) ? 'chart'
      : /home|dashboard/.test(r) ? 'home'
      : /setting|backup|cloud|theme/.test(r) ? 'settings' : '';
  }

  function prePaintDecoratePageIcons() {
    if (typeof window.glNgDecorateIconsNow === 'function') {
      try { window.glNgDecorateIconsNow(); return; } catch (_) {}
    }
    if (document.body?.classList.contains('printing-customer-bill') || document.body?.classList.contains('goldleaf-tag-printing')) return;
    const roots = [document.getElementById('app'), ...Array.from(document.querySelectorAll('.retail-modal:not(.gl-ng-qr-sheet)'))].filter(Boolean);
    for (const root of roots) {
      root.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="number"]):not([type="date"]):not([type="datetime-local"]):not([data-gl-qr-attached])').forEach(inp => {
        inp.setAttribute('data-gl-qr-attached', '1');
        if (inp.closest('.rc-scan-wrap,.rc-q-tag-wrap,.rb-tag-field-unified,#rcQuoteTagBar,gl-angular-shell,#pdfPrintArea,#rcTagPrintSheet,.rc-v2c-tag-searchbox')) return;
        const meta = ((inp.name || '') + ' ' + (inp.id || '') + ' ' + (inp.placeholder || '')).toLowerCase();
        if (!/(tagcode|tag_code|barcode|\bhuid\b|scan tag|search tag|tag \/ huid|qr)/.test(meta)) return;
        const parent = inp.parentElement;
        if (!parent || parent.querySelector('.gl-scan-btn,[onclick*="QrScanner"],[onclick*="ScanTag"]')) return;
        const wrap = document.createElement('div');
        wrap.className = 'gl-ng-inline-qr-wrap';
        inp.before(wrap);
        wrap.appendChild(inp);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gl-ng-scan-qr-pill';
        btn.setAttribute('data-gl-ico', '1');
        btn.title = 'Scan QR / Barcode';
        btn.setAttribute('aria-label', 'Scan QR');
        btn.innerHTML = NG_ICO.qr + '<span>Scan QR</span>';
        btn.addEventListener('click', ev => {
          ev.preventDefault();
          ev.stopPropagation();
          if (typeof window.openQrScanner === 'function') {
            window.openQrScanner({
              title: 'Scan QR / Tag Code',
              onScan: val => {
                inp.value = val;
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                inp.dispatchEvent(new Event('change', { bubbles: true }));
              }
            });
          }
        });
        wrap.appendChild(btn);
      });

      root.querySelectorAll('button[onclick*="QrScanner"]:not([data-gl-ico]),button[onclick*="ScanTag"]:not([data-gl-ico]),button.gl-scan-btn:not([data-gl-ico]),button.rc-quote-scan-tab:not([data-gl-ico])').forEach(btn => {
        btn.setAttribute('data-gl-ico', '1');
        const txt = (btn.textContent || '').trim();
        if (btn.classList.contains('gl-scan-btn') || btn.classList.contains('rc-quote-scan-tab') || txt === '' || txt === '\u25A3') {
          if (!btn.querySelector('svg')) btn.innerHTML = NG_ICO.qr;
          if (!btn.title) btn.title = 'Scan QR / Barcode';
        } else {
          const clean = txt.replace(/^[▣🏷📷]\s*/u, '').trim();
          const lbl = /qr/i.test(clean) ? clean : 'Scan QR';
          btn.innerHTML = NG_ICO.qr + '<span>' + lbl + '</span>';
          btn.classList.add('gl-ng-has-ico');
        }
      });

      root.querySelectorAll('.top h1:not([data-gl-ico]), .rb-header h1:not([data-gl-ico]), .panel h2:not([data-gl-ico]), .rb-section-head h2:not([data-gl-ico]), .rc-section-title h2:not([data-gl-ico])').forEach(h => {
        h.setAttribute('data-gl-ico', '1');
        if (h.closest('#pdfPrintArea,#rcTagPrintSheet,.c2-auth-card') || h.querySelector('svg,.gl-ng-ico')) return;
        const txt = (h.textContent || '').trim();
        if (!txt || LEADING_SYM_RE.test(txt)) return;
        const key = pickNgIconKey(txt, '');
        if (key && NG_ICO[key]) {
          h.insertAdjacentHTML('afterbegin', '<span class="gl-ng-head-ico" aria-hidden="true">' + NG_ICO[key] + '</span>');
          h.classList.add('gl-ng-head-with-ico');
        }
      });

      root.querySelectorAll('.cards .card > label:not([data-gl-ico]), .erp-metric > span:first-child:not([data-gl-ico])').forEach(lbl => {
        lbl.setAttribute('data-gl-ico', '1');
        if (lbl.querySelector('svg,.gl-ng-ico')) return;
        const txt = (lbl.textContent || '').trim();
        if (!txt || LEADING_SYM_RE.test(txt)) return;
        const key = pickNgIconKey(txt, 'summary');
        if (key && NG_ICO[key]) {
          lbl.insertAdjacentHTML('afterbegin', NG_ICO[key]);
          lbl.classList.add('gl-ng-lbl-with-ico');
        }
      });

      root.querySelectorAll('button:not(.gl-icon-act):not([data-gl-ico]):not([data-gl-ng-done])').forEach(btn => {
        btn.setAttribute('data-gl-ng-done', '1');
        if (btn.closest('#pdfPrintArea,#rcTagPrintSheet,.c2-tabs,.business-mode,.rc-gst-pill,.rc-switch-pill-track,table td,.gl-icon-act-bar,.rb-history-actions,.rc-history-actions,.rco-row-actions,.rco-compact-actions,.platform-row-actions') || btn.querySelector('svg,.gl-ng-ico,img')) return;
        const txt = (btn.textContent || '').trim();
        if (!txt || txt.length <= 2 || txt === '\xD7' || txt === '\u2715' || LEADING_SYM_RE.test(txt)) return;
        const extra = (btn.getAttribute('onclick') || '') + ' ' + (btn.className || '');
        const key = pickNgIconKey(txt, extra);
        if (!key || !NG_ICO[key]) return;
        const firstSpan = btn.querySelector(':scope > span:first-child');
        if (firstSpan && btn.classList.contains('exchange-toggle')) {
          firstSpan.insertAdjacentHTML('afterbegin', NG_ICO[key] + ' ');
        } else {
          btn.insertAdjacentHTML('afterbegin', NG_ICO[key]);
          btn.classList.add('gl-ng-has-ico');
        }
      });
    }
  }

  function prePaintNormalize() {
    if (typeof erpIsAdmin === 'function' && erpIsAdmin()) {
      document.body.classList.remove('rb-active', 'rc-active');
      document.querySelectorAll('#nav > button:not([data-sa-nav]):not(.more-button)').forEach(b => b.remove());
      if (typeof erpBuildShell === 'function') {
        try { erpBuildShell(); } catch (_) {}
      }
    }
    if (typeof window.glEnhanceTablesNow === 'function') {
      try { window.glEnhanceTablesNow(); } catch (_) {}
    }
    if (typeof window.glIconifyTableActions === 'function') {
      try { window.glIconifyTableActions(); } catch (_) {}
    }
    try { prePaintDecoratePageIcons(); } catch (_) {}
    if (typeof window.glTranslateApp === 'function') {
      try { window.glTranslateApp(); } catch (_) {}
    }
  }

  // 3. Route & Sub-View Detection + Session Refresh Persistence
  function routeKey() {
    const admin = typeof erpIsAdmin === 'function' && erpIsAdmin();
    const p = admin ? ('ADMIN:' + (typeof platformPage !== 'undefined' ? platformPage : 'Dashboard')) : (typeof page !== 'undefined' ? page : 'Dashboard');
    const ws = typeof workspaceMode !== 'undefined' ? workspaceMode : 'retail';
    const authed = (typeof session !== 'undefined' && session) ? '1' : '0';
    const hasAcc = (typeof goldleafContext !== 'undefined' && goldleafContext?.has_access) ? '1' : '0';
    const scrOk = (window.glScreenState && window.glScreenState.checked && !window.glScreenState.allowed) ? '0' : '1';
    return [authed, hasAcc, scrOk, ws, p].join('|');
  }

  function detectSubView(appEl) {
    const parts = [];
    if (typeof rpSection !== 'undefined' && typeof page !== 'undefined' && page === 'Purchase') parts.push('rp:' + rpSection);
    if (typeof rbSection !== 'undefined' && typeof page !== 'undefined' && page === 'Sales Entry') parts.push('rb:' + rbSection);
    if (typeof rcSection !== 'undefined' && typeof page !== 'undefined' && page === 'Sales Entry') parts.push('rc:' + rcSection);
    if (typeof rcChitTab !== 'undefined' && typeof page !== 'undefined' && page === 'Chit') parts.push('chit:' + rcChitTab);
    if (typeof glProductStep !== 'undefined' && typeof page !== 'undefined' && page === 'Products') parts.push('prod:' + glProductStep);
    if (typeof rvStockPage !== 'undefined' && typeof page !== 'undefined' && page === 'Stock & Tagging') parts.push('stk:' + rvStockPage + ':' + (typeof rvTab !== 'undefined' ? rvTab : '') + ':' + (typeof rvTagTab !== 'undefined' ? rvTagTab : '') + ':' + (typeof rvLotTab !== 'undefined' ? rvLotTab : ''));
    if (window.rgaState && typeof page !== 'undefined' && page === 'Accounts') parts.push('acc:' + (window.rgaState.tab || ''));
    if (window.rcoState && typeof page !== 'undefined' && (page === 'Order Tracking' || page === 'CRM')) parts.push('rco:' + (window.rcoState.orderTab || '') + ':' + (window.rcoState.crmTab || '') + ':' + (window.rcoState.orderViewId || ''));
    if (window.rarState && typeof page !== 'undefined' && page === 'Reports') parts.push('rep:' + (window.rarState.active || ''));

    let tabIdx = -1;
    if (appEl) {
      const tabBar = appEl.querySelector('.rb-purchase-tabs, .rb-tabs, .rc-chit-tabs, .rc-tabs, .rc-subtabs, .rga-nav, .rv-tabs, .rco-tabs, [role="tablist"]:not(.rc-mtab-bar):not(.rc-switch-pill-track)');
      if (tabBar) {
        const btns = Array.from(tabBar.querySelectorAll('button'));
        tabIdx = btns.findIndex(b => b.classList.contains('active') || b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true');
        if (tabIdx >= 0) {
          const activeLabel = (btns[tabIdx].getAttribute('aria-label') || btns[tabIdx].textContent || '').replace(/\s+/g, ' ').trim();
          parts.push('domtab:' + tabIdx + ':' + activeLabel);
        }
      }
    }
    return { key: parts.join('|'), idx: tabIdx };
  }

  function getSubContentTargets(appEl) {
    if (!appEl) return [];
    const rpScreen = appEl.querySelector(':scope > .rp-screen, :scope > .retail-sale-screen');
    if (rpScreen) {
      const children = Array.from(rpScreen.children).filter(el =>
        !el.classList.contains('rb-header') &&
        !el.classList.contains('rb-tabs') &&
        !el.classList.contains('rb-purchase-tabs') &&
        !el.classList.contains('rb-mobile-section') &&
        !el.classList.contains('retail-modal-backdrop') &&
        !el.classList.contains('hidden')
      );
      if (children.length) return children;
    }
    const rcContent = appEl.querySelector('.rc-screen > .rc-content');
    if (rcContent) {
      const children = Array.from(rcContent.children).filter(el =>
        !el.classList.contains('rc-tabs') &&
        !el.classList.contains('rc-chit-tabs') &&
        !el.classList.contains('rc-mobile-select') &&
        !el.classList.contains('hidden')
      );
      if (children.length) return children;
    }
    const rgaMain = appEl.querySelector('.rga-main, .rv-main, .rar-main, .rco-main');
    if (rgaMain) return [rgaMain];

    const fallback = Array.from(appEl.children).filter(el =>
      el.tagName !== 'HEADER' &&
      !el.classList.contains('top') &&
      !el.classList.contains('rb-header') &&
      !el.classList.contains('rb-tabs') &&
      !el.classList.contains('rc-tabs') &&
      !el.classList.contains('retail-modal-backdrop') &&
      !el.classList.contains('hidden')
    );
    return fallback.length ? fallback : [appEl];
  }

  function animateElements(els, cls, ms) {
    if (!els || !els.length) return;
    if (document.documentElement.classList.contains('gl-no-boot-anim')) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const el of els) {
      if (!el) continue;
      el.classList.remove('gl-page-enter', 'gl-tab-enter-right', 'gl-tab-enter-left', 'gl-sub-enter-right', 'gl-sub-enter-left', 'gl-sub-enter-fade');
      void el.offsetWidth;
      el.classList.add(cls);
      clearTimeout(el.__glAnimTimer);
      el.__glAnimTimer = setTimeout(() => el.classList.remove(cls), ms || 175);
    }
  }

  // Persist route & sub-tab in sessionStorage so F5 / Ctrl+R refreshes back to the exact active page & tab smoothly
  let restoredScrollPending = null;
  function saveSessionRoute() {
    try {
      if (window.__glBootPhase) return;
      const uid = (typeof session !== 'undefined' && session?.user?.id)
        ? session.user.id
        : (localStorage.getItem('goldleaf_demo_active') === '1' ? 'demo' : '');
      if (!uid) {
        sessionStorage.removeItem(ROUTE_SESSION_KEY);
        return;
      }
      const appEl = document.getElementById('app');
      const navEl = document.getElementById('nav');
      const payload = {
        v: 1,
        uid,
        ts: Date.now(),
        ws: typeof workspaceMode !== 'undefined' ? workspaceMode : 'retail',
        page: typeof page !== 'undefined' ? page : 'Dashboard',
        platformPage: typeof platformPage !== 'undefined' ? platformPage : '',
        registerType: typeof registerType !== 'undefined' ? registerType : 'customer',
        ledgerType: typeof ledgerType !== 'undefined' ? ledgerType : 'customer',
        summaryType: typeof summaryType !== 'undefined' ? summaryType : 'customer',
        rpSection: typeof rpSection !== 'undefined' ? rpSection : 'Purchase',
        rbSection: typeof rbSection !== 'undefined' ? rbSection : 'Bill',
        rcSection: typeof rcSection !== 'undefined' ? rcSection : 'Bill',
        rcChitTab: typeof rcChitTab !== 'undefined' ? rcChitTab : 'Group',
        glProductStep: typeof glProductStep !== 'undefined' ? glProductStep : 'Product',
        rvStockPage: typeof rvStockPage !== 'undefined' ? rvStockPage : 'tagging',
        rvTab: typeof rvTab !== 'undefined' ? rvTab : 'group-list',
        rvTagTab: typeof rvTagTab !== 'undefined' ? rvTagTab : 'tagging',
        rvLotTab: typeof rvLotTab !== 'undefined' ? rvLotTab : 'list',
        rgaTab: window.rgaState?.tab || '',
        rcoOrderTab: window.rcoState?.orderTab || '',
        rcoCrmTab: window.rcoState?.crmTab || '',
        rarActive: window.rarState?.active || '',
        winY: window.scrollY || 0,
        appY: appEl ? appEl.scrollTop : 0,
        navY: navEl ? navEl.scrollTop : 0
      };
      sessionStorage.setItem(ROUTE_SESSION_KEY, JSON.stringify(payload));
      if (typeof platformViewStateKey === 'function' && uid !== 'demo') {
        try {
          localStorage.setItem(platformViewStateKey(), JSON.stringify({
            workspaceMode: payload.ws,
            page: payload.page,
            retailSection: payload.rcSection
          }));
        } catch (_) {}
      }
    } catch (_) {}
  }

  window.glRestoreSessionRoute = function () {
    try {
      const qs = new URLSearchParams(location.search);
      if (qs.has('signup') || qs.has('demo') || qs.has('chit')) return false;
      const raw = JSON.parse(sessionStorage.getItem(ROUTE_SESSION_KEY) || 'null');
      if (!raw || raw.v !== 1) return false;
      const uid = (typeof session !== 'undefined' && session?.user?.id)
        ? session.user.id
        : (localStorage.getItem('goldleaf_demo_active') === '1' ? 'demo' : '');
      if (!uid || raw.uid !== uid) return false;
      // Expire after 12 hours of tab inactivity
      if (raw.ts && Date.now() - raw.ts > 12 * 3600 * 1000) return false;

      if (!qs.has('admin')) {
        if (typeof workspaceMode !== 'undefined' && (raw.ws === 'retail' || raw.ws === 'wholesale')) workspaceMode = raw.ws;
        if (typeof page !== 'undefined' && raw.page) page = raw.page;
        if (typeof platformPage !== 'undefined' && typeof raw.platformPage === 'string') platformPage = raw.platformPage;
        if (typeof platformLoadedUser !== 'undefined' && uid && uid !== 'demo') platformLoadedUser = uid;
      }
      if (typeof registerType !== 'undefined' && raw.registerType) registerType = raw.registerType;
      if (typeof ledgerType !== 'undefined' && raw.ledgerType) ledgerType = raw.ledgerType;
      if (typeof summaryType !== 'undefined' && raw.summaryType) summaryType = raw.summaryType;
      if (typeof rpSection !== 'undefined' && raw.rpSection) rpSection = raw.rpSection;
      if (typeof rbSection !== 'undefined' && raw.rbSection) rbSection = raw.rbSection;
      if (typeof rcSection !== 'undefined' && raw.rcSection) rcSection = raw.rcSection;
      if (typeof rcChitTab !== 'undefined' && raw.rcChitTab) rcChitTab = raw.rcChitTab;
      if (typeof glProductStep !== 'undefined' && raw.glProductStep) glProductStep = raw.glProductStep;
      if (typeof rvStockPage !== 'undefined' && raw.rvStockPage) rvStockPage = raw.rvStockPage;
      if (typeof rvTab !== 'undefined' && raw.rvTab) rvTab = raw.rvTab;
      if (typeof rvTagTab !== 'undefined' && raw.rvTagTab) rvTagTab = raw.rvTagTab;
      if (typeof rvLotTab !== 'undefined' && raw.rvLotTab) rvLotTab = raw.rvLotTab;
      if (window.rgaState && raw.rgaTab) window.rgaState.tab = raw.rgaTab;
      if (window.rcoState) {
        if (raw.rcoOrderTab) window.rcoState.orderTab = raw.rcoOrderTab;
        if (raw.rcoCrmTab) window.rcoState.crmTab = raw.rcoCrmTab;
      }
      if (window.rarState && typeof raw.rarActive === 'string') window.rarState.active = raw.rarActive;

      restoredScrollPending = {
        winY: Number(raw.winY) || 0,
        appY: Number(raw.appY) || 0,
        navY: Number(raw.navY) || 0
      };
      return true;
    } catch (_) {
      return false;
    }
  };

  window.glApplyRestoredScroll = function () {
    if (!restoredScrollPending) return;
    const s = restoredScrollPending;
    restoredScrollPending = null;
    try {
      const navEl = document.getElementById('nav');
      const appEl = document.getElementById('app');
      if (navEl && s.navY > 0) navEl.scrollTop = s.navY;
      if (appEl && s.appY > 0) appEl.scrollTop = s.appY;
      if (s.winY > 0) window.scrollTo({ top: s.winY, left: 0, behavior: 'instant' });
    } catch (_) {}
  };

  window.addEventListener('pagehide', saveSessionRoute);
  window.addEventListener('beforeunload', saveSessionRoute);

  // --- Vue 3 KeepAlive Multi-Customer Estimation Manager ---
  const estTabCache = new Map();
  let vueTabsApp = null;
  let vueTabsHostEl = null;

  const estStore = VueRef ? VueRef.reactive({
    tabs: [{ id: 'qt-1', label: 'Customer 1' }],
    activeTabId: 'qt-1'
  }) : {
    tabs: [{ id: 'qt-1', label: 'Customer 1' }],
    activeTabId: 'qt-1'
  };

  function syncVueTabStore() {
    if (!Array.isArray(window.rcQuoteTabs)) return;
    estStore.tabs = window.rcQuoteTabs.map(t => ({ id: t.id, label: t.label || 'Customer' }));
    estStore.activeTabId = window.rcQuoteActiveTabId || (estStore.tabs[0]?.id || 'qt-1');
  }

  function renderVueTabStrip(mountEl) {
    if (!mountEl || !VueRef) return;
    syncVueTabStore();
    if (vueTabsApp && vueTabsHostEl === mountEl && mountEl.childElementCount > 0) return;
    if (vueTabsApp) {
      try { vueTabsApp.unmount(); } catch (_) {}
      vueTabsApp = null;
    }
    vueTabsHostEl = mountEl;
    const { createApp, h } = VueRef;
    vueTabsApp = createApp({
      setup() {
        return () => h('div', { class: 'rc-mtab-bar', role: 'tablist', 'aria-label': 'Customer estimation tabs' }, [
          h('div', { class: 'rc-mtab-strip' },
            estStore.tabs.map(t => {
              const isAct = t.id === estStore.activeTabId;
              return h('div', {
                key: t.id,
                class: ['rc-mtab', isAct ? 'active' : ''],
                role: 'tab',
                'aria-selected': String(isAct),
                onClick: () => window.rcQuoteSwitchTab(t.id)
              }, [
                isAct ? h('span', { class: 'rc-mtab-dot' }) : null,
                h('span', t.label || 'Customer'),
                estStore.tabs.length > 1
                  ? h('button', {
                      type: 'button',
                      class: 'rc-mtab-x',
                      title: 'Close tab',
                      'aria-label': 'Close tab',
                      onClick: e => { e.stopPropagation(); window.rcQuoteCloseTab(t.id); }
                    }, '×')
                  : null
              ]);
            })
          ),
          h('button', {
            type: 'button',
            class: 'gl-icon-act primary rc-mtab-add',
            'data-gl-ico': 'plus',
            title: 'New Customer Tab',
            'aria-label': 'New Customer Tab',
            onClick: () => window.rcQuoteAddTab()
          }, '＋')
        ]);
      }
    });
    vueTabsApp.mount(mountEl);
    prePaintNormalize();
  }

  function mountVueTabBarInForm(form) {
    if (!form || !VueRef) return;
    let slot = form.querySelector('#rcEstVueTabsMount');
    const existingBar = form.querySelector('.rc-mtab-bar');
    if (!slot && existingBar) {
      slot = document.createElement('div');
      slot.id = 'rcEstVueTabsMount';
      existingBar.replaceWith(slot);
    }
    if (slot) renderVueTabStrip(slot);
  }

  function captureCurrentTabState(tabId) {
    const form = document.getElementById('rcEstimateForm');
    const host = form?.querySelector('#rcEstSplitHost');
    if (!form || !host || !tabId) return null;
    const rt = typeof window.rcGetEstRuntime === 'function' ? window.rcGetEstRuntime() : {};
    const snap = {
      hostEl: host,
      editId: rt.editId || '',
      mode: rt.mode || 'tag',
      ogItems: Array.isArray(rt.ogItems) ? rt.ogItems : [],
      ogEditId: rt.ogEditId || '',
      ogLocked: !!rt.ogLocked,
      syncedId: rt.syncedId || null,
      accState: Object.assign({}, window.rcEstAccState || {})
    };
    estTabCache.set(tabId, snap);
    return snap;
  }

  function swapSplitHostSmooth(newHostEl, direction) {
    const form = document.getElementById('rcEstimateForm');
    const curHost = form?.querySelector('#rcEstSplitHost');
    if (!form || !curHost || !newHostEl) return;

    const animClass = direction === 'prev' ? 'gl-tab-enter-left' : 'gl-tab-enter-right';
    curHost.replaceWith(newHostEl);
    mountVueTabBarInForm(form);
    animateElements([newHostEl], animClass, 210);
    if (typeof window.rcInitEstSplitter === 'function') window.rcInitEstSplitter();
    if (typeof window.rcRecalc === 'function') window.rcRecalc();
    prePaintNormalize();
  }

  function buildFreshTabHostEl() {
    if (typeof window.rcQuoteForm !== 'function') return null;
    const tmp = document.createElement('div');
    tmp.innerHTML = window.rcQuoteForm();
    return tmp.querySelector('#rcEstSplitHost');
  }

  function installEstimationTabHooks() {
    if (window.__glVueEstHooksInstalled || !VueRef) return;
    if (typeof window.rcQuoteAddTab !== 'function' || typeof window.rcQuoteSwitchTab !== 'function') return;
    window.__glVueEstHooksInstalled = true;

    window.rcQuoteAddTab = function () {
      const form = document.getElementById('rcEstimateForm');
      if (!form || !VueRef) return;
      captureCurrentTabState(window.rcQuoteActiveTabId);

      const id = 'qt-' + Date.now();
      const num = window.rcQuoteTabs.length + 1;
      window.rcQuoteTabs.push({ id, label: 'Customer ' + num, draft: null, editId: null, items: [], ogItems: [] });
      window.rcQuoteActiveTabId = id;
      window.rcSetEstRuntime?.({
        editId: '',
        itemsCache: [],
        ogItems: [],
        ogEditId: '',
        ogLocked: false,
        syncedId: '__tab_' + id
      });

      const freshHost = buildFreshTabHostEl();
      if (freshHost) {
        swapSplitHostSmooth(freshHost, 'next');
        syncVueTabStore();
        document.getElementById('rcQuoteCustInput')?.focus({ preventScroll: true });
      }
      if (typeof say === 'function') say('Opened new customer tab (Customer ' + num + ').');
    };

    window.rcQuoteSwitchTab = function (tabId) {
      if (tabId === window.rcQuoteActiveTabId) return;
      const form = document.getElementById('rcEstimateForm');
      if (!form) return;

      const prevIdx = window.rcQuoteTabs.findIndex(t => t.id === window.rcQuoteActiveTabId);
      const nextIdx = window.rcQuoteTabs.findIndex(t => t.id === tabId);
      const next = window.rcQuoteTabs[nextIdx];
      if (!next) return;

      captureCurrentTabState(window.rcQuoteActiveTabId);
      window.rcQuoteActiveTabId = tabId;

      const cached = estTabCache.get(tabId);
      if (cached?.hostEl) {
        window.rcSetEstRuntime?.({
          editId: cached.editId || '',
          mode: cached.mode || 'tag',
          ogItems: cached.ogItems || [],
          ogEditId: cached.ogEditId || '',
          ogLocked: !!cached.ogLocked,
          syncedId: cached.syncedId || ('__tab_' + tabId)
        });
        if (cached.accState) window.rcEstAccState = Object.assign({}, cached.accState);
        swapSplitHostSmooth(cached.hostEl, nextIdx < prevIdx ? 'prev' : 'next');
        syncVueTabStore();
      } else {
        window.rcSetEstRuntime?.({
          editId: next.editId || '',
          itemsCache: Array.isArray(next.items) ? JSON.parse(JSON.stringify(next.items)) : [],
          ogItems: Array.isArray(next.ogItems) ? JSON.parse(JSON.stringify(next.ogItems)) : [],
          ogEditId: '',
          ogLocked: false,
          syncedId: next.editId || ('__tab_' + tabId)
        });
        const builtHost = buildFreshTabHostEl();
        if (builtHost) {
          swapSplitHostSmooth(builtHost, nextIdx < prevIdx ? 'prev' : 'next');
          syncVueTabStore();
        }
      }
    };

    window.rcQuoteCloseTab = async function (tabId) {
      if (window.rcQuoteTabs.length <= 1) return;
      const cached = estTabCache.get(tabId);
      const isActive = window.rcQuoteActiveTabId === tabId;
      const hostEl = isActive ? document.getElementById('rcEstimateForm') : cached?.hostEl;
      const itemCount = hostEl
        ? hostEl.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row').length
        : (window.rcQuoteTabs.find(x => x.id === tabId)?.items?.length || 0);
      const tab = window.rcQuoteTabs.find(x => x.id === tabId);
      if (tab && itemCount > 0) {
        const firstProduct = hostEl?.querySelector('#rcQuoteTable tbody tr.rc-quote-row [name="product"]')?.value?.trim();
        if ((itemCount > 1 || firstProduct) && !(await glModalConfirm('Close tab "' + (tab.label || 'Customer') + '"? Unsaved changes in this tab will be discarded.'))) {
          return;
        }
      }
      estTabCache.delete(tabId);
      const wasActive = window.rcQuoteActiveTabId === tabId;
      window.rcQuoteTabs = window.rcQuoteTabs.filter(x => x.id !== tabId);
      if (wasActive && window.rcQuoteTabs[0]) {
        window.rcQuoteActiveTabId = '';
        window.rcQuoteSwitchTab(window.rcQuoteTabs[0].id);
      } else {
        syncVueTabStore();
      }
    };

    document.addEventListener('change', e => {
      const f = e.target?.closest?.('#rcEstimateForm');
      if (!f) return;
      const tab = window.rcQuoteTabs.find(t => t.id === window.rcQuoteActiveTabId);
      if (!tab) return;
      const cid = f.elements?.customerId?.value || '';
      const cname = cid && typeof accountName === 'function' ? accountName(cid, 'customer') : '';
      const docNo = String(f.elements?.documentNo?.value || '').trim();
      const idx = window.rcQuoteTabs.indexOf(tab) + 1;
      tab.label = docNo && cname
        ? docNo.slice(0, 12) + ' · ' + cname.split(' ')[0]
        : (cname || (docNo ? docNo.slice(0, 14) : 'Customer ' + idx));
      syncVueTabStore();
    }, true);

    window.glVueInvalidateEstTab = function (tabId) {
      estTabCache.delete(tabId || window.rcQuoteActiveTabId);
    };
  }

  // --- Universal Zero-Flicker Page & Sub-Tab Render Pipeline ---
  let lastRoute = routeKey();
  let lastSub = { key: '', idx: -1 };
  const baseRender = window.render;

  window.render = function () {
    const appEl = document.getElementById('app');
    const navEl = document.getElementById('nav');
    const prevRoute = lastRoute;
    const nextRoute = routeKey();
    const prevSub = lastSub;
    const isEstBefore = prevRoute.endsWith('|Estimation / Quotation') || prevRoute.endsWith('|Retail Estimation');

    // Keep live Estimation tab DOM cached in KeepAlive when leaving Estimation to visit other pages
    if (isEstBefore && prevRoute !== nextRoute) {
      captureCurrentTabState(window.rcQuoteActiveTabId);
    }

    const prevAppScroll = appEl ? appEl.scrollTop : 0;
    const prevWinY = window.scrollY || 0;
    const prevNavScroll = navEl ? navEl.scrollTop : 0;

    window.__glInRender = true;
    let result;
    try {
      result = baseRender.apply(this, arguments);
      lastRoute = nextRoute;

      // Keep left sidebar scroll position rock-steady across every click & sub-tab change
      if (navEl && prevNavScroll > 0) {
        navEl.scrollTop = prevNavScroll;
      }

      installEstimationTabHooks();
      const estForm = document.getElementById('rcEstimateForm');
      if (estForm) {
        const curRt = typeof window.rcGetEstRuntime === 'function' ? window.rcGetEstRuntime() : {};
        const cached = prevRoute !== nextRoute ? estTabCache.get(window.rcQuoteActiveTabId) : null;
        if (cached?.hostEl && (cached.editId || '') === (curRt.editId || '')) {
          window.rcSetEstRuntime?.({
            editId: cached.editId || '',
            mode: cached.mode || 'tag',
            ogItems: cached.ogItems || [],
            ogEditId: cached.ogEditId || '',
            ogLocked: !!cached.ogLocked,
            syncedId: cached.syncedId || ('__tab_' + window.rcQuoteActiveTabId)
          });
          if (cached.accState) window.rcEstAccState = Object.assign({}, cached.accState);
          const curHost = estForm.querySelector('#rcEstSplitHost');
          if (curHost) curHost.replaceWith(cached.hostEl);
          if (typeof window.rcInitEstSplitter === 'function') window.rcInitEstSplitter();
          if (typeof window.rcRecalc === 'function') window.rcRecalc();
        }
        mountVueTabBarInForm(estForm);
        syncVueTabStore();
      }

      // Run ALL table, SVG icon, QR button, and i18n passes synchronously BEFORE first paint (0.000 CLS)
      prePaintNormalize();

      const nextSub = detectSubView(appEl);
      lastSub = nextSub;

      if (prevRoute !== nextRoute && appEl) {
        if (!restoredScrollPending) {
          appEl.scrollTop = 0;
          if (window.scrollY > 0) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
        const target = appEl.querySelector(':scope > .rc-screen, :scope > .rp-screen, :scope > .retail-sale-screen, :scope > .rb-screen') || appEl;
        animateElements([target], 'gl-page-enter', 160);
      } else if (prevSub.key !== nextSub.key && prevSub.key !== '' && appEl) {
        // Smooth directional sub-tab transition (e.g. Purchase -> Purchase Payment, Sales -> Receipt, Chit -> Member)
        if (!restoredScrollPending) {
          appEl.scrollTop = 0;
          if (window.scrollY > 0) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
        const dirCls = (prevSub.idx >= 0 && nextSub.idx >= 0 && prevSub.idx !== nextSub.idx)
          ? (nextSub.idx > prevSub.idx ? 'gl-sub-enter-right' : 'gl-sub-enter-left')
          : 'gl-sub-enter-fade';
        animateElements(getSubContentTargets(appEl), dirCls, 165);
      } else if (appEl && !restoredScrollPending) {
        // Same page & same sub-tab (e.g. filter, edit, or background sync): preserve exact scroll offsets
        if (prevAppScroll > 0) appEl.scrollTop = prevAppScroll;
        if (prevWinY > 0 && window.scrollY !== prevWinY) {
          window.scrollTo({ top: prevWinY, left: 0, behavior: 'instant' });
        }
      }

      saveSessionRoute();
    } finally {
      window.__glInRender = false;
    }

    return result;
  };
})();
