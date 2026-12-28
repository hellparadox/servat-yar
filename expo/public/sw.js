// ثروت‌یار service worker. Caches ONLY the app's own static files.
// Anything cross-origin (Supabase, Rork auth, price APIs) is never intercepted or stored.
const CACHE = 'servatyar-static-v1';
const SHELL = '/';

const isStaticPath = (path) =>
  path.startsWith('/_expo/static/') ||
  path.startsWith('/assets/') ||
  path.startsWith('/pwa/') ||
  path === '/manifest.webmanifest' ||
  path === '/favicon.ico';

// Store the page and the scripts it names, so the app opens offline after one visit.
async function precache() {
  const cache = await caches.open(CACHE);
  const response = await fetch(SHELL, { cache: 'no-store' });
  if (!response.ok) return;
  const html = await response.clone().text();
  await cache.put(SHELL, response);
  // A Set: the stylesheet is named twice and addAll rejects duplicate requests.
  const scripts = [...new Set([...html.matchAll(/(?:src|href)="(\/_expo\/static\/[^"]+)"/g)].map((m) => m[1]))];
  await cache.addAll([...scripts, '/manifest.webmanifest', '/pwa/apple-touch-icon.png']);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Always try the network first so a new version shows at once; the shell is the offline fallback.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && url.pathname === SHELL && !url.search) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((c) => c.put(SHELL, copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(SHELL)) || Response.error())
    );
    return;
  }

  if (!isStaticPath(url.pathname)) return;
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          const type = response.headers.get('content-type') || '';
          // A missing file answered by the SPA fallback page must not be cached as the file.
          if (response.ok && !type.includes('text/html')) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)));
          }
          return response;
        })
    )
  );
});
