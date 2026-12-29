import { NextRequest, NextResponse } from 'next/server';
import { isAuthCookie } from '@/lib/auth/identity';
import { getNeonAuth } from '@/lib/auth/neon';
import { eventBySlug } from '@/lib/calendar/events.mjs';
import { contentSecurityPolicy, rendersPerRequest, scriptHash } from '@/lib/http/csp.mjs';
import { getOrCreateRequestId } from '@/lib/observability/telemetry.mjs';
import { canonicalRedirect } from '@/lib/site/canonical-host.mjs';
import { introInitScript } from '@/lib/site/intro-script';
import { SITE_URL } from '@/lib/site/seo';
import { themeInitScript } from '@/lib/site/theme-script';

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

/** The two inline scripts in app/layout.tsx, which never change, so they need no nonce. */
const LAYOUT_SCRIPTS = [themeInitScript, introInitScript].map(scriptHash);

/** Adds the request ID, and the page's own policy when it has one. */
function stamp(res: Response, requestId: string, policy: string | null) {
  const mark = (headers: Headers) => {
    headers.set('x-request-id', requestId);
    if (policy) headers.set('Content-Security-Policy', policy);
  };
  try {
    mark(res.headers);
    return res;
  } catch {
    const headers = new Headers(res.headers);
    mark(headers);
    return new NextResponse(res.body, { status: res.status, statusText: res.statusText, headers });
  }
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
    return stamp(missing, requestId, null);
  }

  if (request.method === 'GET' || request.method === 'HEAD') {
    const target = canonicalRedirect({ host: request.headers.get('host'), env: process.env.VERCEL_ENV, siteUrl: SITE_URL, path: pathname, search });
    if (target) return stamp(NextResponse.redirect(target, 308), requestId, null);
  }

  const forwardedHeaders = new Headers(request.headers);
  forwardedHeaders.set('x-request-id', requestId);
  // Next puts the nonce it finds in this request header on its scripts, so only our own may reach it.
  forwardedHeaders.delete('content-security-policy');
  forwardedHeaders.delete('content-security-policy-report-only');
  const policy = rendersPerRequest(pathname)
    ? contentSecurityPolicy({ nonce: crypto.randomUUID().replaceAll('-', ''), hashes: LAYOUT_SCRIPTS, dev: process.env.NODE_ENV === 'development' })
    : null;
  if (policy) forwardedHeaders.set('content-security-policy', policy);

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
    return stamp(res, requestId, policy);
  }
  const neon = getNeonAuth();
  if (neon) {
    neonMiddleware ??= neon.middleware({ loginUrl: '/sign-in', publicRoutes: NEON_PASS_THROUGH });
    // It passes on the headers of the request it is given, so give it ours.
    const res = await neonMiddleware(new NextRequest(request.nextUrl, { method: request.method, headers: forwardedHeaders }));
    return stamp(res, requestId, policy);
  }
  return stamp(NextResponse.next({ request: { headers: forwardedHeaders } }), requestId, policy);
}

export const config = {
  matcher: [
    // Every page (for main-address redirect + request IDs) and API route (request tracing; session refresh stays gated by refreshesSession).
    '/((?!api/|_next/static|_next/image|.*\\.[a-z0-9]+$).*)',
    '/api/:path*',
  ],
};
