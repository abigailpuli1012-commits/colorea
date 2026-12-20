/* Colorea: guarda todo para que funcione sin internet.
   Cambia el número de versión cuando publiques cambios para que se actualice. */
const CACHE = 'colorea-v6';
const LIB = 'colorea-lib'; // los dibujos no cambian: se guardan aparte y no se borran al actualizar la app
const FILES = ['./', 'index.html', 'style.css', 'js/lineart.js', 'js/brushes.js', 'js/library.js', 'js/app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== LIB).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // Dibujos de la biblioteca: primero lo guardado, y si no está se baja y se guarda.
  if (url.pathname.includes('/lib/')) {
    e.respondWith(
      caches.open(LIB).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const r = await fetch(req);
        if (r && r.ok) cache.put(req, r.clone());
        return r;
      })
    );
    return;
  }

  // La app: primero lo guardado (abre al instante y sin internet) y, con conexión, se refresca para la próxima vez.
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((r) => { if (r && r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      return (await net) || (await cache.match('index.html')) || Response.error();
    })
  );
});
