// Offline cache. Bump VERSION whenever you change any file below.
const VERSION = 'v5';
const CACHE = 'ledger-' + VERSION;
const REQUIRED = ['./', './index.html'];
const OPTIONAL = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const NET_TIMEOUT = 4000;   // if the network is slower than this, use the saved copy

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(async c => {
        await c.addAll(REQUIRED);                                        // must succeed
        await Promise.all(OPTIONAL.map(f => c.add(f).catch(() => {})));  // a missing icon must not break offline
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Only handle same-origin GET requests. Sync POSTs to Google are never touched.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // Network first (so updates arrive). Offline, or too slow (WiFi with no internet), use the saved copy.
  const net = fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
    return res;
  });
  const timeout = new Promise((_, rej) => setTimeout(rej, NET_TIMEOUT));
  e.respondWith(
    Promise.race([net, timeout]).catch(() =>
      caches.match(r, { ignoreSearch: true }).then(m => m || net.catch(() => caches.match('./index.html')))
    )
  );
});