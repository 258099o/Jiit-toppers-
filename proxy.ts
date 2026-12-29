import { NextResponse, type NextRequest } from 'next/server';
import { isAuthCookie } from '@/lib/auth/identity';
import { getNeonAuth } from '@/lib/auth/neon';
import { eventBySlug } from '@/lib/calendar/events.mjs';
import { getOrCreateRequestId } from '@/lib/observability/telemetry.mjs';
import { canonicalRedirect } from '@/lib/site/canonical-host.mjs';
import { SITE_URL } from '@/lib/site/seo';

// Pages decide for themselves who may see them (signed-out visitors get a
// sign-in prompt, not a redirect), so every matched route is "public" to the
// Neon middleware. It still refreshes sessions and finishes Google sign-in.
const NEON_PASS_THROUGH = [
  '/', '/sign-in', '/auth', '/dashboard', '/academics', '/vault', '/exams', '/careers', '/campus',
  '/community', '/hackathons', '/notifications', '/settings', '/account', '/admin', '/api',
];

// Routes whose auth session is refreshed: pages and API routes that read or
// mutate per-user data. Add new protected routes here before they serve
// private data.
const SESSION_EXACT = new Set(['/', '/sign-in', '/api/me']);
const SESSION_PREFIXES = [
  '/auth', '/dashboard', '/academics', '/vault', '/exams', '/careers', '/campus', '/community', '/hackathons',
  '/notifications', '/settings', '/account', '/admin',
  '/api/academic', '/api/resources', '/api/vault', '/api/notifications', '/api/settings', '/api/community', '/api/careers', '/api/admin',
];
const refreshesSession = (path: string) =>
  SESSION_EXACT.has(path) || SESSION_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`));

function decodes(path: string) {
  try { decodeURIComponent(path); return true; } catch { return false; }
}

let neonMiddleware: ((request: NextRequest) => Promise<Response>) | null = null;

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const requestId = getOrCreateRequestId(request.headers);

  // An address with a broken %-code cannot be decoded by any page or route, and would crash it.
  if (!decodes(pathname)) {
    const missing = pathname.startsWith('/api/')
      ? NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
      : NextResponse.rewrite(new URL('/address-not-found', request.url), { status: 404 });
    missing.headers.set('x-request-id', requestId);
    return missing;
  }

  if (request.method === 'GET' || request.method === 'HEAD') {
    const target = canonicalRedirect({ host: request.headers.get('host'), env: process.env.VERCEL_ENV, siteUrl: SITE_URL, path: pathname, search });
    if (target) {
      const redirectRes = NextResponse.redirect(target, 308);
      redirectRes.headers.set('x-request-id', requestId);
      return redirectRes;
    }
  }

  const forwardedHeaders = new Headers(request.headers);
  forwardedHeaders.set('x-request-id', requestId);

  const alwaysCheckAuth =
    pathname === '/sign-in' ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/api/auth') ||
    request.nextUrl.searchParams.has('neon_auth_session_verifier');

  const hasSessionCookie = request.cookies.getAll().some(cookie => isAuthCookie(cookie.name));

  if (!refreshesSession(pathname) || (!alwaysCheckAuth && !hasSessionCookie)) {
    // The page starts streaming before it can say an event does not exist, so the 404 is set here.
    const slug = /^\/events\/([^/]+)\/?$/.exec(pathname)?.[1];
    const res = slug && !eventBySlug(slug)
      ? NextResponse.rewrite(request.nextUrl, { status: 404, request: { headers: forwardedHeaders } })
      : NextResponse.next({ request: { headers: forwardedHeaders } });
    res.headers.set('x-request-id', requestId);
    return res;
  }
  const neon = getNeonAuth();
  if (neon) {
    neonMiddleware ??= neon.middleware({ loginUrl: '/sign-in', publicRoutes: NEON_PASS_THROUGH });
    const res = await neonMiddleware(request);
    try {
      res.headers.set('x-request-id', requestId);
    } catch {
      const headers = new Headers(res.headers);
      headers.set('x-request-id', requestId);
      return new NextResponse(res.body, { status: res.status, statusText: res.statusText, headers });
    }
    return res;
  }
  const res = NextResponse.next({ request: { headers: forwardedHeaders } });
  res.headers.set('x-request-id', requestId);
  return res;
}

export const config = {
  matcher: [
    // Every page (for main-address redirect + request IDs) and API route (request tracing; session refresh stays gated by refreshesSession).
    '/((?!api/|_next/static|_next/image|.*\\.[a-z0-9]+$).*)',
    '/api/:path*',
  ],
};
