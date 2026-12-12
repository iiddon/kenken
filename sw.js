/* Service worker KenKen: network-first, cadangan cache untuk offline. Naikkan VERSION di setiap upload. */
const VERSION = 'kenken-v4';
const ASSETS = ['./', 'index.html', 'style.css', 'app.js', 'engine.js', 'themes.js', 'tema-hidup.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'no-store' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('kenken-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isPage = req.mode === 'navigate' || (sameOrigin && (url.pathname.endsWith('/') || url.pathname.endsWith('.html')));
  e.respondWith(
    fetch(isPage ? new Request(req, { cache: 'no-store' }) : req)
      .then((res) => {
        if (res && res.ok && (sameOrigin || url.hostname.includes('fonts.'))) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(isPage ? 'index.html' : req, copy));
        }
        return res;
      })
      .catch(() => caches.match(isPage ? 'index.html' : req).then((r) => r || caches.match(req)))
  );
});
