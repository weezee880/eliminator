// Offline support: always try the network first so updates arrive, fall back to the cache.
const CACHE = 'sector-sentinel-v1';
const FILES = ['./', 'index.html', 'css/style.css'].concat(
  ['config', 'world', 'player', 'game', 'combat', 'enemies', 'waves', 'input', 'sprites', 'renderer',
   'effects', 'reservoirs', 'hud', 'storage', 'ui', 'debug', 'audio', 'controls', 'main'].map(n => `js/${n}.js`));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return response;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
