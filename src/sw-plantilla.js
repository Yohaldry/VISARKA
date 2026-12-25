/* Service worker de VISARKA: permite abrir y usar los paneles sin internet.
   Generado en cada build (vite.config.js) con la lista de archivos de esa versión. */
const VERSION = '__VERSION__';
const ARCHIVOS = __ARCHIVOS__;
const CACHE = `visarka-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request('/', { cache: 'no-store' })).catch(() => {})).finally(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Se conserva también la versión anterior: una pestaña abierta antes de publicar aún puede pedir sus archivos.
  e.waitUntil(caches.keys().then((ks) => {
    const viejas = ks.filter((k) => k.startsWith('visarka-') && k !== CACHE).sort().slice(0, -1);
    return Promise.all(viejas.map((k) => caches.delete(k)));
  }).then(() => self.clients.claim()));
});

// Un panel pide guardar toda la aplicación para poder usarla sin conexión.
self.addEventListener('message', (e) => {
  if (e.data?.tipo !== 'guardar-todo') return;
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    const ya = new Set((await c.keys()).map((r) => new URL(r.url).pathname));
    for (const a of ARCHIVOS) {
      if (ya.has(a)) continue;
      try { await c.add(a); } catch { /* se intenta en la próxima visita */ }
    }
  }));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Páginas: primero la red; sin conexión, la última versión guardada.
  if (req.mode === 'navigate') {
    const guardada = () => caches.match('/', { cacheName: CACHE, ignoreVary: true }).then((r) => r || caches.match('/', { ignoreVary: true }));
    const red = fetch(req, { cache: 'no-store' }).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put('/', copia)); }
      return r;
    });
    // Si la red tarda más de 6 s, se abre la versión guardada (si la hay); si no, se sigue esperando la red.
    const tope = new Promise((ok) => setTimeout(ok, 6000)).then(guardada).then((r) => r || red);
    e.respondWith(Promise.race([red.catch(() => guardada().then((r) => r || Response.error())), tope]));
    return;
  }

  // Archivos de la app (con hash, no cambian): primero el caché.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/geo/') || /\.(png|svg|jpg|webp|woff2?)$/.test(url.pathname)) {
    e.respondWith(caches.match(req, { ignoreVary: true }).then((g) => g || fetch(req).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); }
      return r;
    })).catch(() => fetch(req)));
  }
});
