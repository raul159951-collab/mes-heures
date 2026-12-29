// Réseau d'abord, copie locale si hors ligne
const V = 'heures-14', F = ['./', 'style.css', 'app.js', 'logique.js', 'rapport.js', 'oomi.svg', 'manifest.json', 'carte/leaflet.js', 'carte/leaflet.css', 'mascotte/liquid.js', 'mascotte/animations.js', 'mascotte/liquid.css', 'icone-180.png', 'icone-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => (await (await caches.open(V)).match(e.request, { ignoreSearch: true })) || Response.error()));
});
