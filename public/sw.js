// cache-first for files that never change under the same address
const CACHE = 'watch-v1';
const fixed = url =>
  url.startsWith('https://cdn.jsdelivr.net/npm/@mediapipe/') ||
  url.startsWith('https://storage.googleapis.com/mediapipe-models/') ||
  url.startsWith(self.registration.scope + 'assets/');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { url, method } = e.request;
  if (method !== 'GET' || !fixed(url)) return; // page and dial pictures stay fresh
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(url);
    if (hit) return hit;
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (res.ok) e.waitUntil(cache.put(url, res.clone()).catch(() => {}));
    return res;
  }));
});
