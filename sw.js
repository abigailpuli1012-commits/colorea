/* Colorea: guarda todo para que funcione sin internet.
   Cambia el número de versión cuando publiques cambios para que se actualice. */
const CACHE = 'colorea-v12';
const LIB = 'colorea-lib'; // los dibujos no cambian: se guardan aparte y no se borran al actualizar la app
const FILES = ['./', 'index.html', 'style.css', 'js/lineart.js', 'js/brushes.js', 'js/library.js', 'js/app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  // 'reload' se salta la memoria del navegador: siempre se baja lo último que hay publicado
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(FILES.map((f) => fetch(new Request(f, { cache: 'reload' })).then((r) => (r.ok ? c.put(f, r) : null)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== LIB).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), ms))]);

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

  // La app: con internet siempre la versión más nueva; sin internet (o si va muy lento), la guardada.
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await withTimeout(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }), 4500);
      if (r && r.ok) cache.put(req, r.clone());
      return r;
    } catch (err) {
      return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('index.html')) || Response.error();
    }
  })());
});
