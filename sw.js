/* Colorea: guarda todo para que funcione sin internet.
   Cambia el número de versión cuando publiques cambios para que se actualice. */
const CACHE = 'colorea-v3';
const FILES = ['./', 'index.html', 'style.css', 'js/lineart.js', 'js/brushes.js', 'js/app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Primero lo guardado (abre al instante y sin internet) y, si hay conexión,
   se refresca en segundo plano para la próxima vez. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((r) => { if (r && r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || (await cache.match('index.html')) || Response.error();
    })
  );
});
