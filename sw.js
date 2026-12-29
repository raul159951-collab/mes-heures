// Réseau d'abord, copie locale si hors ligne
const V = 'heures-1', F = ['./', 'style.css', 'app.js', 'logique.js', 'manifest.json', 'polices/barlow-condensed-600.woff2', 'polices/barlow-condensed-700.woff2', 'polices/chivo-mono-600.woff2', 'img/machine.webp', 'img/voyant.webp', 'img/touche.webp', 'img/email.webp', 'img/carton.webp', 'icone-180.png', 'icone-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(F))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; })
    .catch(async () => (await (await caches.open(V)).match(e.request, { ignoreSearch: true })) || Response.error()));
});
