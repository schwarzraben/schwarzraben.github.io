// Cache para funcionar offline na academia. Mude a versão ao publicar alterações.
const CACHE = 'treino-v7';
const FILES = ['./', 'index.html', 'app.js', 'nutri.js', 'exercises.js', 'planner.js', 'manifest.webmanifest', 'icon.svg', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.includes('/api/') || url.pathname.startsWith('/__')) return; // dados sempre da rede
  // Fotos dos exercícios: cache primeiro (não mudam). Resto: rede primeiro, cache se estiver offline.
  if (url.pathname.includes('/img/ex/')) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })));
    return;
  }
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && !r.headers.get('x-treino-login')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
