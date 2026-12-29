/* 電波がなくても開けるようにする。つながるときは新しい版を取り、だめなら保存した版を出す。 */
const CACHE = 'farm-v1';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icons/icon-192.png',
  'js/data.js', 'js/geo.js', 'js/plants.js', 'js/figures.js', 'js/avatar.js', 'js/world.js', 'js/log.js', 'js/app.js', 'js/pwa.js',
  'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if(e.request.method !== 'GET') return;
  /* 自分のファイルは、端末が覚えた古い版を使わず、毎回新しいか確かめる */
  const own = e.request.url.startsWith(self.location.origin);
  e.respondWith(fetch(e.request, own ? {cache:'no-cache'} : undefined).then(res => {
    if(res.ok || res.type === 'opaque'){ const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, {ignoreSearch:true})));
});
