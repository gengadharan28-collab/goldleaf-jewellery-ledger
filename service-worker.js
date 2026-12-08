const CACHE = 'goldleaf-shell-v2661';
const CORE_SHELL = [
  './',
  './index.html',
  './super-admin.html',
  './erp-theme.css?v=2.39.09',
  './mobile-erp-layout.css?v=2.38.67',
  './retail-sales.css?v=2.38.91&purchasefields=31',
  './retail-estimate-chit.css?v=2.39.04&autocut=2',
  './gl-est-rateboard.css?v=2.39.09',
  './retail-crm-orders.css?v=2.38.84',
  './entry-compact.css?v=2.21.10',
  './retail-mobile-polish.css?v=2.38.61',
  './supabase.min.js?v=2.119.2',
  './qrcode.min.js?v=2.10.54',
  './gl-modal-system.js?v=2.38.54',
  './gl-autocomplete.js?v=2.38.40',
  './app-v2.js?v=2.39.09',
  './admin-panel.js?v=2.39.09',
  './pdf-templates-v21281.js?v=2.39.04&mono=51&notable=1&dark=2&sharedlayout=4&download=1&voucherLayer=1',
  './direct-print-helper.js?v=2.39.04&crisp=39&native560=3',
  './erp-ui.js?v=2.39.09&clean=11&tamil=5&hodash=1&ratebar=2',
  './retail-sales.js?v=2.39.09&termsfilter=1&srfull=5&customersearch=1&cashchange=1&qsync=1',
  './retail-purchases.js?v=2.38.84&rcmhistory=1&payment=38',
  './retail-estimate-chit.js?v=2.39.09&chitfull=1&srfull=5&qret=6&digitalterms=1&customersearch=1&quoteround=1&cashchange=1&oldlabel=1&sharedlayout=3&sizematrix=3',
  './retail-crm-orders.js?v=2.38.84&repairfull=1',
  './retail-product-workflow.js?v=2.39.00',
  './retail-stock-verification.js?v=2.38.93&stockroof=2',
  './retail-lot-entry.js?v=2.38.90&detaillists=1',
  './retail-groups-accounts.js?v=2.39.10&compactroof=1&srfull=2&supplierledger=35&pinbrand=1',
  './retail-tag-reports.js?v=2.38.11',
  './retail-all-reports.js?v=2.39.02&reportsroof=2&srfull=2',
  './retail-jewel-loan.js?v=2.38.12&loanfix=5',
  './gl-datatable-drill.js?v=2.39.09',
  './gl-ui-theme-studio.js?v=2.38.97',
  './gl-update-center.js?v=2.39.10',
  './gl-voice-call.js?v=2.38.48',
  './qr-scanner.js?v=2.38.60&turbo=3',
  './vendor/zxing-wasm/zxing-reader.iife.js?v=2.2.1',
  './vendor/zxing-wasm/zxing_reader.wasm?v=2.2.1',
  './vue.global.prod.js?v=3.5.13',
  './gl-vue-shell.js?v=2.39.09',
  './gl-security-shield.js?v=2.39.08',
  './ng-engine/main.js?v=2431',
  './ng-engine/styles.css?v=2429'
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
    // Only auto-activate on initial install; never skipWaiting over an active session on refresh!
    if (!self.registration || !self.registration.active) {
      await self.skipWaiting();
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.registration.navigationPreload?.disable().catch(() => {});
    await self.clients.claim();

    await caches.open(CACHE);
    const keys = await caches.keys();
    const previous = keys.filter(key => key.startsWith('goldleaf-shell-') && key !== CACHE);
    await Promise.all(previous.map(key => caches.delete(key)));
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      client.postMessage({ type: 'SW_ACTIVATED', cache: CACHE });
    }
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'skipWaiting' || event.data?.type === 'SKIP_WAITING' || event.data === 'applyUpdate') {
    self.skipWaiting();
  } else if (event.data?.type === 'CLEAR_CACHES') {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith('goldleaf-shell-')).map(k => caches.delete(k)));
    })());
  } else if (event.data?.type === 'PREWARM_URLS') {
    // Keep active shell cache immutable until user explicitly accepts "Update Now".
    return;
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  const reqUrl = new URL(event.request.url);

  if (/\/sri-renuga-(?:savings|management)\.html$/.test(reqUrl.pathname)) return;

  if (reqUrl.pathname.endsWith('/version.json') || reqUrl.pathname.endsWith('/service-worker.js') || reqUrl.searchParams.has('_prewarm')) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const forceFresh = reqUrl.searchParams.has('gl_fresh') || reqUrl.searchParams.has('_upd');
      const isSuperAdminHtml = reqUrl.pathname.endsWith('/super-admin.html');
      const cached = isSuperAdminHtml
        ? ((await cache.match('./super-admin.html')) || (await cache.match('./index.html')) || (await cache.match('./')))
        : ((await cache.match('./index.html')) || (await cache.match('./')));
      if (cached && !forceFresh) return cached;
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 3200);
        const response = await fetch(event.request, { cache: 'no-store', signal: ctl.signal }).finally(() => clearTimeout(timer));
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
  let payload = { title: 'Goldleaf ERP', body: 'New alert from Goldleaf Jewellery ERP.', tag: 'goldleaf-alert', route: 'Rate Book' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = Object.assign(payload, parsed || {});
    }
  } catch (_) {
    try { if (event.data) payload.body = event.data.text(); } catch (_) {}
  }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Goldleaf ERP', {
      body: payload.body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: payload.tag || 'goldleaf-alert',
      renotify: true,
      vibrate: [180, 80, 180],
      data: { route: payload.route || 'Rate Book' }
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetRoute = event.notification?.data?.route || 'Rate Book';
  event.waitUntil((async () => {
    const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of allClients) {
      if ('focus' in client) {
        await client.focus();
        client.postMessage({ type: 'GL_NAVIGATE_ROUTE', route: targetRoute });
        return;
      }
    }
    if (self.clients.openWindow) {
      await self.clients.openWindow('./index.html');
    }
  })());
});
