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

/* Text or a PDF shared to the installed app is kept on this device only, until
 * My JIIT opens and takes it (lib/client/shared-import.ts). It is not sent to the server.
 */
const SHARE = '/portal/share';
const SHARE_CACHE = 'jt-share';
const SHARE_MAX_PDF = 5 * 1024 * 1024;
const SHARE_MAX_TEXT = 200000;

async function takeShare(request) {
  const open = result => Response.redirect(`/portal?shared=${result}`, 303);
  try {
    const form = await request.formData();
    const file = form.get('file');
    const text = form.get('text');
    let kept;
    if (file && typeof file !== 'string' && file.size) {
      if (file.size > SHARE_MAX_PDF) return open('large');
      const start = await file.slice(0, 1024).text();
      if (file.type !== 'application/pdf' || !start.includes('%PDF-')) return open('type');
      kept = new Response(file, { headers: { 'Content-Type': 'application/pdf' } });
    } else if (typeof text === 'string' && text.trim()) {
      if (text.length > SHARE_MAX_TEXT) return open('large');
      kept = new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    } else return open('empty');
    await (await caches.open(SHARE_CACHE)).put(SHARE, kept);
    return open('ready');
  } catch {
    return open('failed');
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method === 'POST' && url.origin === self.location.origin && url.pathname === SHARE) {
    event.respondWith(takeShare(request));
    return;
  }
  if (request.method !== 'GET') return;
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
