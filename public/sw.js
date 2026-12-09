const CACHE_NAME = 'mrch-stat-v2';

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(['./', './index.html', './manifest.webmanifest']).catch(() => {})
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

// Network-first for data JSON (so weekly updates arrive fresh), stale-while-revalidate for assets
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML/navigation and data JSON so updates appear immediately on first reload
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.includes('/data/')) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      const networkFetch = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

// Periodic Background Sync (supported on Chrome/Android PWAs)
self.addEventListener('periodicsync', event => {
  if (event.tag === 'weekly-sermon-check') {
    event.waitUntil(checkAndNotifyWeeklySermons());
  }
});

async function checkAndNotifyWeeklySermons() {
  try {
    const res = await fetch('./data/sermons.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const cache = await caches.open(CACHE_NAME);
    const prevRes = await cache.match('./_last_notified_updated_at');
    const prevUpdatedAt = prevRes ? await prevRes.text() : '';

    if (data.updatedAt && data.updatedAt !== prevUpdatedAt) {
      await cache.put('./_last_notified_updated_at', new Response(data.updatedAt));
      if (prevUpdatedAt) {
        await self.registration.showNotification('명륜교회 말씀 아카이브', {
          body: '지난 주 설교 말씀들이 새로 업데이트되었습니다. 확인해보세요!',
          icon: './icons/icon-192.png',
          badge: './icons/icon-192.png',
          tag: 'weekly-sermon-update',
          data: { url: './' },
        });
      }
    }
  } catch {
    // ignore background fetch failures
  }
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
