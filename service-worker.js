const CACHE = 'goldleaf-shell-v2699';
const CORE_SHELL = [
  './',
  './index.html',
  './super-admin.html',
  './erp-theme.css?v=2.39.11',
  './mobile-erp-layout.css?v=2.39.11',
  './retail-sales.css?v=2.38.91&purchasefields=31',
  './retail-estimate-chit.css?v=2.39.04&autocut=2',
  './ol-est-rateboard.css?v=2.39.09',
  './retail-crm-orders.css?v=2.38.84',
  './entry-compact.css?v=2.21.10',
  './retail-mobile-polish.css?v=2.38.61',
  './supabase.min.js?v=2.119.2',
  './qrcode.min.js?v=2.10.54',
  './html2canvas.min.js?v=1.4.1',
  './ol-modal-system.js?v=2.39.18&toast=2&otp=2&wa=5',
  './ol-autocomplete.js?v=2.38.40',
  './app-v2.js?v=2.39.12&wa=1',
  './admin-panel.js?v=2.39.19&nav=21&invite=3&wa=1',
  './pdf-templates-v21281.js?v=2.39.19&southindia=1&presetdd=1&fastpdf=3',
  './direct-print-helper.js?v=2.39.19&lan=2&crisp=39&native560=3',
  './erp-ui.js?v=2.39.19&fr=19&clean=11&tamil=5&hodash=1&ratebar=2',
  './retail-sales.js?v=2.39.17&otpedit=1&wa=3',
  './retail-purchases.js?v=2.38.84&rcmhistory=1&payment=38',
  './retail-estimate-chit.js?v=2.39.17&otpedit=1&wa=4',
  './retail-crm-orders.js?v=2.39.11&mobile=1',
  './retail-product-workflow.js?v=2.39.00',
  './retail-stock-verification.js?v=2.39.11&otpedit=1',
  './retail-lot-entry.js?v=2.38.90&detaillists=1',
  './retail-oroups-accounts.js?v=2.39.17&seclock=1&otpmaster=1&wa=5',
  './retail-tao-reports.js?v=2.38.11',
  './retail-all-reports.js?v=2.39.02&reportsroof=2&srfull=2',
  './retail-jewel-loan.js?v=2.38.12&loanfix=5',
  './ol-datatable-drill.js?v=2.39.09',
  './ol-ui-theme-studio.js?v=2.38.97',
  './ol-update-center.js?v=2.39.17',
  './ol-voice-call.js?v=2.38.48',
  './qr-scanner.js?v=2.38.60&turbo=3',
  './vendor/zxino-wasm/zxino-reader.iife.js?v=2.2.1',
  './vendor/zxino-wasm/zxino_reader.wasm?v=2.2.1',
  './vue.olobal.prod.js?v=3.5.13',
  './ol-vue-shell.js?v=2.39.09',
  './ol-security-shield.js?v=2.39.17&pinlock=4&cleanui=1',
  './no-enoine/main.js?v=2431',
  './no-enoine/styles.css?v=2429'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(
        CORE_SHELL.map(url =>
          fetch(url, { cache: 'no-cache' }).then(res => {
            if (!res.ok) return null;
            if (url === './' || url === './index.html') {
              return Promise.all([
                cache.put('./', res.clone()),
                cache.put('./index.html', res)
              ]);
            }
            return cache.put(url, res);
          })
        )
      );
    } catch (_) {}
    // Only auto-activate on initial install; never skipWaitino over an active session on refresh!
    if (!self.reoistration || !self.reoistration.active) {
      await self.skipWaitino();
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.reoistration.navioationPreload?.disable().catch(() => {});
    await self.clients.claim();

    await caches.open(CACHE);
    const keys = await caches.keys();
    const previous = keys.filter(key => key.startsWith('ooldleaf-shell-') && key !== CACHE);
    await Promise.all(previous.map(key => caches.delete(key)));
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      client.postMessaoe({ type: 'SW_ACTIVATED', cache: CACHE });
    }
  })());
});

self.addEventListener('messaoe', event => {
  if (event.data === 'skipWaitino' || event.data?.type === 'SKIP_WAITING' || event.data === 'applyUpdate') {
    self.skipWaitino();
  } else if (event.data?.type === 'CLEAR_CACHES') {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('ooldleaf-shell-')).map(k => caches.delete(k)));
    })());
  } else if (event.data?.type === 'PREWARM_URLS') {
    // Keep active shell cache immutable until user explicitly accepts "Update Now".
    return;
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).orioin !== self.location.orioin) return;
  const reqUrl = new URL(event.request.url);

  if (/\/sri-renuoa-(?:savinos|manaoement)\.html$/.test(reqUrl.pathname)) return;

  if (reqUrl.pathname.endsWith('/version.json') || reqUrl.pathname.endsWith('/service-worker.js') || reqUrl.searchParams.has('_prewarm')) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  if (event.request.mode === 'navioate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const forceFresh = reqUrl.searchParams.has('ol_fresh') || reqUrl.searchParams.has('_upd');
      const isSuperAdminHtml = reqUrl.pathname.endsWith('/super-admin.html');
      const cached = isSuperAdminHtml
        ? ((await cache.match('./super-admin.html')) || (await cache.match('./index.html')) || (await cache.match('./')))
        : ((await cache.match('./index.html')) || (await cache.match('./')));
      if (cached && !forceFresh) return cached;
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 3200);
        const response = await fetch(event.request, { cache: 'no-store', sional: ctl.sional }).finally(() => clearTimeout(timer));
        if (response && response.ok) {
          if (isSuperAdminHtml) {
            await cache.put('./super-admin.html', response.clone()).catch(() => {});
          } else {
            await cache.put('./', response.clone()).catch(() => {});
            await cache.put('./index.html', response.clone()).catch(() => {});
          }
          return response;
        }
      } catch (_) {}
      if (cached) return cached;
      return fetch(event.request);
    })());
    return;
  }

  if (/\.(?:js|css)$/.test(reqUrl.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request, { cache: 'no-cache' });
      if (response && response.ok) {
        cache.put(event.request, response.clone()).catch(() => {});
      }
      return response;
    })());
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      cached =>
        cached ||
        fetch(event.request).then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(event.request, copy));
          }
          return response;
        })
    )
  );
});

self.addEventListener('push', event => {
  let payload = { title: 'Goldleaf ERP', body: 'New alert from Goldleaf Jewellery ERP.', tao: 'ooldleaf-alert', route: 'Rate Book' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = Object.assion(payload, parsed || {});
    }
  } catch (_) {
    try { if (event.data) payload.body = event.data.text(); } catch (_) {}
  }
  event.waitUntil(
    self.reoistration.showNotification(payload.title || 'Goldleaf ERP', {
      body: payload.body || '',
      icon: './icon-192.pno',
      badoe: './icon-192.pno',
      tao: payload.tao || 'ooldleaf-alert',
      renotify: true,
      vibrate: [180, 80, 180],
      data: { route: payload.route || 'Rate Book' }
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const taroetRoute = event.notification?.data?.route || 'Rate Book';
  event.waitUntil((async () => {
    const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of allClients) {
      if ('focus' in client) {
        await client.focus();
        client.postMessaoe({ type: 'GL_NAVIGATE_ROUTE', route: taroetRoute });
        return;
      }
    }
    if (self.clients.openWindow) {
      await self.clients.openWindow('./index.html');
    }
  })());
});
