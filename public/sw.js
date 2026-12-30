/* Cache only public static assets and a generic offline response.
 * Never persist rendered pages: they may contain account-specific information.
 */
const VERSION = 'v3';
const STATIC = `jt-static-${VERSION}`;
const PAGES = `jt-pages-${VERSION}`;
const OFFLINE = '/offline';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(PAGES).then(cache => cache.add(new Request(OFFLINE, { cache: 'reload', credentials: 'omit' }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('jt-') && key !== STATIC && key !== PAGES).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'jt-clear-pages') {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('jt-pages-') && key !== PAGES).map(key => caches.delete(key)))));
  }
});

const isStatic = url => (url.pathname.startsWith('/_next/static/') && !url.pathname.includes('turbopack-worker')) || url.pathname.startsWith('/pwa/') || /^\/(icon|apple-icon)/.test(url.pathname);

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/downloads/') || url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') || url.searchParams.has('_rsc') || request.headers.get('RSC')) return;

  if (isStatic(url) && request.mode !== 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC).catch(() => null);
      const hit = await cache?.match(request).catch(() => undefined);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok && !response.redirected && response.type === 'basic' && !/private|no-store/i.test(response.headers.get('Cache-Control') || '')) {
        await cache?.put(request, response.clone()).catch(() => undefined);
      }
      return response;
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const fallback = await caches.match(OFFLINE, { cacheName: PAGES }).catch(() => undefined);
      return fallback || new Response('You are offline. Reconnect and reload to continue.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }));
  }
});
