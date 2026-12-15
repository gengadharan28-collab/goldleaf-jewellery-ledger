const CACHE = 'goldleaf-shell-v2811';
const ASSET_CACHE = 'goldleaf-assets-v1';
const CORE_SHELL = [
  './',
  './index.html',
  './erp-theme.css?v=2738',
  './mobile-erp-layout.css?v=2.39.11',
  './retail-sales.css?v=2806',
  './retail-estimate-chit.css?v=2.39.04&autocut=2',
  './gl-est-rateboard.css?v=2.39.09',
  './retail-crm-orders.css?v=2790',
  './entry-compact.css?v=2.21.10',
  './retail-mobile-polish.css?v=2.38.61',
  './supabase.min.js?v=2.119.2',
  './qrcode.min.js?v=2.10.54',
  './html2canvas.min.js?v=1.4.1',
  './gl-modal-system.js?v=2.39.24&toast=3&otp=2&wa=6',
  './gl-autocomplete.js?v=2.38.40',
  './app-v2.js?v=2802',
  './admin-panel.js?v=2802',
  './pdf-templates-v21281.js?v=2803',
  './direct-print-helper.js?v=2803',
  './erp-ui.js?v=2784',
  './retail-sales.js?v=2787',
  './retail-purchases.js?v=2811',
  './retail-estimate-chit.js?v=2811',
  './retail-crm-orders.js?v=2790',
  './gl-whatsapp-marketing.js?v=2767',
  './gl-subscriptions-offers.js?v=2756',
  './gl-print-studio.js?v=2758',
  './gl-phone-contacts.js?v=2780',
  './retail-groups-accounts.js?v=2787',
  './retail-product-workflow.js?v=2.39.00',
  './retail-stock-verification.js?v=2783',
  './retail-lot-entry.js?v=2.38.90&detaillists=1',
  './retail-tag-reports.js?v=2783',
  './retail-all-reports.js?v=2.39.23&flyout=1',
  './retail-jewel-loan.js?v=2.38.12&loanfix=5',
  './gl-datatable-drill.js?v=2.39.09',
  './gl-ui-theme-studio.js?v=2.38.97',
  './gl-update-center.js?v=2811',
  './gl-voice-call.js?v=2.39.19&calltarget=1',
  './qr-scanner.js?v=2.38.60&turbo=3',
  './vue.global.prod.js?v=3.5.13',
  './gl-vue-shell.js?v=2.39.09',
  './gl-security-shield.js?v=2.39.19&pinlock=5&cleanui=1',
  './ng-engine/main.js?v=2431'
];

// Turbo Instant Install: never block SW activation on downloading 45 unchanged files (~4 MB)!
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const res = await fetch('./index.html', { cache: 'no-store' });
      if (res && res.ok) {
        await Promise.all([
          cache.put('./', res.clone()),
          cache.put('./index.html', res)
        ]);
      }
    } catch (_) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.registration.navigationPreload?.disable().catch(() => {});
    await self.clients.claim();
    const keys = await caches.keys();
    // Delete only old HTML shell caches; keep ASSET_CACHE (goldleaf-assets-v1) so unchanged ?v= JS/CSS load in 0ms!
    const previous = keys.filter(key => (key.startsWith('goldleaf-shell-') || key.startsWith('ooldleaf-shell-')) && key !== CACHE);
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
      await Promise.all(keys.filter(k => k.startsWith('goldleaf-shell-') || k.startsWith('ooldleaf-shell-')).map(k => caches.delete(k)));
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

  // Network-first for HTML navigation so updates go live immediately without stale index.html
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 3200);
        const response = await fetch(event.request, { cache: 'no-store', signal: ctl.signal }).finally(() => clearTimeout(timer));
        if (response && response.ok) {
          await cache.put('./', response.clone()).catch(() => {});
          await cache.put('./index.html', response.clone()).catch(() => {});
          return response;
        }
      } catch (_) {}
      return (await cache.match('./index.html')) || (await cache.match('./')) || fetch(event.request);
    })());
    return;
  }

  if (/\.(?:js|css)$/.test(reqUrl.pathname)) {
    event.respondWith((async () => {
      const targetCacheName = reqUrl.searchParams.has('v') ? ASSET_CACHE : CACHE;
      const cache = await caches.open(targetCacheName);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request, { cache: reqUrl.searchParams.has('v') ? 'default' : 'no-cache' });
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
