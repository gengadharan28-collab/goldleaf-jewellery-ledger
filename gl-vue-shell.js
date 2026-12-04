/* Goldleaf ERP · Vue 3 Zero-Flicker Page Transitions & KeepAlive Multi-Customer Estimation Engine */
(function () {
  if (window.__glVueShellLoaded) return;
  window.__glVueShellLoaded = true;

  const VueRef = window.Vue || null;

  function routeKey() {
    const admin = typeof erpIsAdmin === 'function' && erpIsAdmin();
    const p = admin ? ('ADMIN:' + (typeof platformPage !== 'undefined' ? platformPage : 'Dashboard')) : (typeof page !== 'undefined' ? page : 'Dashboard');
    const ws = typeof workspaceMode !== 'undefined' ? workspaceMode : 'retail';
    const authed = (typeof session !== 'undefined' && session) ? '1' : '0';
    const hasAcc = (typeof goldleafContext !== 'undefined' && goldleafContext?.has_access) ? '1' : '0';
    const scrOk = (window.glScreenState && window.glScreenState.checked && !window.glScreenState.allowed) ? '0' : '1';
    return [authed, hasAcc, scrOk, ws, p].join('|');
  }

  function animateElement(el, cls, ms) {
    if (!el || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    el.classList.remove('gl-page-enter', 'gl-tab-enter-right', 'gl-tab-enter-left');
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(el.__glAnimTimer);
    el.__glAnimTimer = setTimeout(() => el.classList.remove(cls), ms || 220);
  }

  function prePaintNormalize() {
    if (typeof window.glIconifyTableActions === 'function') {
      try { window.glIconifyTableActions(); } catch (_) {}
    }
    if (typeof window.glTranslateApp === 'function') {
      try { window.glTranslateApp(); } catch (_) {}
    }
  }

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
    animateElement(newHostEl, animClass, 210);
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
    if (window.__glVueEstHooksInstalled) return;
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

    window.rcQuoteCloseTab = function (tabId) {
      if (window.rcQuoteTabs.length <= 1) return;
      const cached = estTabCache.get(tabId);
      const itemCount = cached?.hostEl
        ? cached.hostEl.querySelectorAll('#rcQuoteTable tbody tr.rc-quote-row').length
        : (window.rcQuoteTabs.find(x => x.id === tabId)?.items?.length || 0);
      const tab = window.rcQuoteTabs.find(x => x.id === tabId);
      if (tab && itemCount > 0) {
        const firstProduct = cached?.hostEl?.querySelector('#rcQuoteTable tbody tr.rc-quote-row [name="product"]')?.value?.trim();
        if ((itemCount > 1 || firstProduct) && !confirm('Close tab "' + (tab.label || 'Customer') + '"? Unsaved changes in this tab will be discarded.')) {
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

  // --- Smooth Zero-Flicker Page-to-Page Router & Render Pipeline ---
  let lastRoute = routeKey();
  const baseRender = window.render;

  window.render = function () {
    const appEl = document.getElementById('app');
    const prevRoute = lastRoute;
    const nextRoute = routeKey();
    const isEstBefore = prevRoute.endsWith('|Estimation / Quotation') || prevRoute.endsWith('|Retail Estimation');
    const isEstNext = nextRoute.endsWith('|Estimation / Quotation') || nextRoute.endsWith('|Retail Estimation');

    // Keep live Estimation tab DOM cached in KeepAlive when leaving Estimation to visit other pages
    if (isEstBefore && prevRoute !== nextRoute) {
      captureCurrentTabState(window.rcQuoteActiveTabId);
    }

    const prevScroll = appEl ? appEl.scrollTop : 0;
    const prevWinY = window.scrollY || 0;
    window.__glInRender = true;
    let result;
    try {
      result = baseRender.apply(this, arguments);
      lastRoute = nextRoute;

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

      prePaintNormalize();

      if (prevRoute !== nextRoute && appEl) {
        const target = appEl.querySelector('.rc-screen, .rb-screen, section.panel') || appEl;
        animateElement(target, 'gl-page-enter', 145);
      } else if (prevRoute === nextRoute && appEl) {
        if (prevScroll > 0) appEl.scrollTop = prevScroll;
        if (prevWinY > 0 && window.scrollY !== prevWinY) window.scrollTo?.(0, prevWinY);
      }
    } finally {
      window.__glInRender = false;
    }

    return result;
  };
})();
