// Pizzaabend – Service Worker: Offline-Betrieb
//
// Alle App-Dateien einer Version werden gemeinsam gespeichert und gemeinsam ausgeliefert
// (kein Mix aus alten und neuen Dateien). Neue Version = CACHE-Name erhöhen; der Browser lädt
// dann alle Dateien neu und aktiviert sie.
const CACHE = 'pizzaabend-v1.2.0';
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './app.js', './store.js', './db.js', './ui.js', './fx.js', './pizza.js',
  './setup.js', './order.js', './bake.js', './pair.js', './sync.js',
  './drag.js', './topping-order.js', './drawings.js',
  './lib/peerjs.min.js', './lib/qr.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pizzaabend-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Selbstheilung: Fehlen Dateien (z. B. weil eine andere App derselben Adresse den Speicher geleert hat),
// werden bei bestehender Verbindung alle gemeinsam neu geladen. Ohne Internet passiert einfach nichts.
let healing = null;
function heal() {
  healing ||= (async () => {
    const cache = await caches.open(CACHE);
    const hits = await Promise.all(ASSETS.map((u) => cache.match(u)));
    if (hits.every(Boolean)) return;
    await cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })));
  })().catch(() => {}).finally(() => { healing = null; });
  return healing;
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return Response.error();
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Vermittlungsserver (PeerJS) & Co. nie anfassen
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scope)) return;
  if (req.mode === 'navigate') {
    // App-Seite immer aus dem Speicher (auch mit #join=… im Link)
    e.respondWith(caches.open(CACHE).then((c) => c.match('./index.html')).then((hit) => hit || fetch(req)));
    e.waitUntil(heal());
    return;
  }
  e.respondWith(cacheFirst(req));
});
