const CACHE_NAME = 'simple-symptom-tracker-v2';
const appRoot = new URL(self.registration.scope).pathname.endsWith('/')
  ? new URL(self.registration.scope).pathname
  : `${new URL(self.registration.scope).pathname}/`;
const APP_SHELL = [
  appRoot,
  `${appRoot}manifest.webmanifest`,
  `${appRoot}favicon.svg`,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('simple-symptom-tracker-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(appRoot, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(appRoot)) || Response.error()),
    );
    return;
  }

  // Vite's development modules have stable URLs and must never be cached.
  if (
    url.pathname.includes('/@vite/') ||
    url.pathname.includes('/@react-refresh') ||
    url.pathname.includes('/node_modules/.vite/') ||
    /\/src\/.*\.(tsx?|jsx?)$/.test(url.pathname)
  ) {
    return;
  }

  // Production bundles use content-hashed filenames, so cache-first is safe.
  if (!url.pathname.includes('/assets/')) return;

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
