/*
 * JIIT Toppers service worker: makes the site installable and usable offline.
 * - The site's own scripts, styles, fonts and icons: cache first (their names change when they change).
 * - Pages: network first; the last copy you opened is shown when you are offline.
 * - API calls, sign-in and RSC requests are never cached.
 * Signing out sends 'jt-clear-pages', which deletes the saved pages.
 */
const VERSION = 'v1';
const STATIC = `jt-static-${VERSION}`;
const PAGES = `jt-pages-${VERSION}`;
const OFFLINE = '/offline';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(PAGES).then(cache => cache.add(new Request(OFFLINE, { cache: 'reload' }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('jt-') && key !== STATIC && key !== PAGES).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'jt-clear-pages') {
    event.waitUntil(caches.delete(PAGES).then(() => caches.open(PAGES)).then(cache => cache.add(OFFLINE)).catch(() => undefined));
  }
});

const isStatic = url => url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/pwa/') || /^\/(icon|apple-icon)/.test(url.pathname) || url.pathname.startsWith('/__nextjs_font/');

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Downloads (the Android APK) go straight to the network and are never cached.
  if (url.pathname.startsWith('/downloads/') || url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') || url.searchParams.has('_rsc') || request.headers.get('RSC')) return;

  if (isStatic(url)) {
    event.respondWith(
      caches.match(request).then(hit => hit || fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(STATIC).then(cache => cache.put(request, copy));
        }
        return response;
      })),
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && !response.redirected && response.type === 'basic') {
            const copy = response.clone();
            caches.open(PAGES).then(cache => cache.put(url.pathname, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(url.pathname, { cacheName: PAGES })) || (await caches.match(OFFLINE, { cacheName: PAGES })) || Response.error()),
    );
  }
});
