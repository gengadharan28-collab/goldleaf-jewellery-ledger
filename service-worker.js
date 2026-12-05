const CACHE = 'goldleaf-shell-v2515';
const CORE_SHELL = [
  './',
  './index.html',
  './erp-theme.css?v=2.16.0',
  './mobile-erp-layout.css?v=2.11.7',
  './retail-sales.css?v=2.16.2&purchasefields=30',
  './retail-estimate-chit.css?v=2.24.2&autocut=2',
  './entry-compact.css?v=2.21.10',
  './retail-mobile-polish.css?v=2.21.10',
  './supabase.min.js?v=2.119.2',
  './qrcode.min.js?v=2.10.54',
  './app-v2.js?v=2.23.0&delpay=1&sr=1',
  './admin-panel.js?v=2.23.3&cloudfix=8&loanaccess=6&customerapp=3',
  './pdf-templates-v21281.js?v=34&mono=22&notable=1&dark=1&sharedlayout=1&download=1&voucherLayer=1',
  './direct-print-helper.js?v=2.24.0&crisp=8&dark=0',
  './erp-ui.js?v=2.23.3&clean=8&tamil=5',
  './retail-sales.js?v=2.24.9&termsfilter=1&srfull=4&customersearch=1&cashchange=1',
  './retail-purchases.js?v=2.24.10&rcmhistory=1&payment=37',
  './retail-estimate-chit.js?v=2.24.9&chitfull=1&srfull=4&digitalterms=1&customersearch=1&quoteround=1&cashchange=1&oldlabel=1&sharedlayout=1',
  './retail-crm-orders.js?v=2.21.21&repairfull=1',
  './retail-product-workflow.js?v=2.16.7',
  './retail-stock-verification.js?v=2.24.9&stockroof=2',
  './retail-lot-entry.js?v=2.24.6&detaillists=1',
  './retail-groups-accounts.js?v=2.20.2&compactroof=1&srfull=2&supplierledger=35',
  './retail-all-reports.js?v=2.24.5&reportsroof=2&srfull=1',
  './retail-jewel-loan.js?v=2.21.13&loanfix=5',
  './gl-update-center.js?v=2.24.10',
  './vue.global.prod.js?v=3.5.13',
  './gl-vue-shell.js?v=2.23.0',
  './gl-security-shield.js?v=2.23.0',
  './ng-engine/main.js?v=2429',
  './ng-engine/styles.css?v=2429'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(
        CORE_SHELL.map(url =>
          fetch(url, { cache: 'no-cache' }).then(res => (res.ok ? cache.put(url, res) : null))
        )
      );
    } catch (_) {}
    await self.skipWaiting();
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
  } else if (event.data?.type === 'PREWARM_URLS' && Array.isArray(event.data.urls)) {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(
        event.data.urls.map(async u => {
          const res = await fetch(u, { cache: 'no-cache' });
          if (res.ok) {
            if (u === './' || u === './index.html') {
              await cache.put('./', res.clone());
              await cache.put('./index.html', res);
            } else {
              await cache.put(u, res);
            }
          }
        })
      );
    })());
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
    const revalidate = (async () => {
      const response = await fetch(event.request, { cache: 'reload' });
      if (response.ok) {
        const cache = await caches.open(CACHE);
        await cache.put('./', response.clone()).catch(() => {});
        await cache.put('./index.html', response.clone()).catch(() => {});
      }
      return response;
    })();
    event.waitUntil(revalidate.catch(() => {}));

    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = (await cache.match('./index.html')) || (await cache.match('./')) || (await caches.match('./'));
      if (!cached) return revalidate;
      let timer;
      try {
        return await Promise.race([
          revalidate.catch(() => cached),
          new Promise(resolve => { timer = setTimeout(() => resolve(cached), 450); })
        ]);
      } finally {
        clearTimeout(timer);
      }
    })());
    return;
  }

  if (/\.(?:js|css)$/.test(reqUrl.pathname)) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        const refresh = fetch(event.request, { cache: 'no-cache' })
          .then(response => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE).then(cache => cache.put(event.request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || refresh;
      })
    );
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
