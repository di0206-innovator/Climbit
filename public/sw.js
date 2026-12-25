// Network first, falling back to the last cached copy when offline.
const CACHE_NAME = 'climbit-pwa-v3';
const MAX_ENTRIES = 150;

async function store(request, response) {
  const cache = await caches.open(CACHE_NAME);
  await cache.delete(request); // re-adding moves it to the end, so the oldest are dropped first
  await cache.put(request, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map((key) => cache.delete(key)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(['/', '/manifest.json', '/icon.svg'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  // Leave server actions, third parties and Clerk's proxy to the browser
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/__clerk')) return;
  // Only pages and static assets are safe to reuse; user data lives in localStorage
  const cacheable = request.mode === 'navigate' || url.pathname.startsWith('/_next/static/');

  e.respondWith(
    fetch(request)
      .then((response) => {
        if (cacheable && response.ok && !response.redirected) {
          const copy = response.clone();
          e.waitUntil(store(request, copy));
        }
        return response;
      })
      .catch(async () => (await caches.match(request, { ignoreSearch: request.mode === 'navigate' })) || Response.error()),
  );
});
