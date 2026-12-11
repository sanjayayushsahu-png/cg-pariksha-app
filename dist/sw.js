const CACHE_NAME = 'cg-pariksha-v1797008496109';
const FONT_CACHE_NAME = 'cg-pariksha-fonts-v1';

// Automatically replaced at build time with ALL files in dist/ (JS, CSS, HTML, icons, manifest)
const PRECACHE_URLS = [
  "/",
  "/.htaccess",
  "/assets/index-BCzf2hCN.css",
  "/assets/index-CQxmBFxV.js",
  "/icon-192.png",
  "/icon-512.png",
  "/icon.svg",
  "/index.html",
  "/manifest.json"
];

const FALLBACK_CORE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
];

function getUrlsToCache() {
  if (
    Array.isArray(PRECACHE_URLS) &&
    PRECACHE_URLS.length > 0 &&
    PRECACHE_URLS[0] !== '__PRECACHE_URLS__'
  ) {
    return PRECACHE_URLS;
  }
  return FALLBACK_CORE;
}

self.addEventListener('install', (event) => {
  const urls = getUrlsToCache();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        urls.map(async (url) => {
          try {
            const req = new Request(url, { cache: 'reload' });
            const res = await fetch(req);
            if (res && res.ok) {
              await cache.put(url, res);
            }
          } catch {
            // Skip failed optional asset
          }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const allowedCaches = new Set([CACHE_NAME, FONT_CACHE_NAME]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !allowedCaches.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 1. Cache-First for Google Fonts (Noto Sans Devanagari)
  if (
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && (response.status === 200 || response.type === 'opaque')) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return new Response('', { status: 200 });
        }
      })
    );
    return;
  }

  // Only intercept same-origin requests
  if (url.origin !== self.location.origin) return;

  // 2. Navigation requests (HTML): Serve cached index.html immediately if offline
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok) {
            cache.put('/index.html', networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cached =
            (await cache.match('/index.html')) ||
            (await cache.match('/')) ||
            (await cache.match(request));
          if (cached) return cached;
          return new Response('ऑफलाइन कैश उपलब्ध नहीं है। कृपया एक बार ऑनलाइन खोलें।', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })
    );
    return;
  }

  // 3. Cache-First for all static app assets (JS, CSS, SheetJS, icons, manifest)
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached =
        (await cache.match(request)) || (await cache.match(url.pathname));
      if (cached) {
        return cached;
      }

      try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        return new Response('', { status: 503 });
      }
    })
  );
});
