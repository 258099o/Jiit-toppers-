import { NextResponse, type NextRequest } from 'next/server';
import { getNeonAuth } from '@/lib/auth/neon';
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
  '/api/academic', '/api/resources', '/api/notifications', '/api/settings', '/api/community', '/api/careers', '/api/admin',
];
const refreshesSession = (path: string) =>
  SESSION_EXACT.has(path) || SESSION_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`));

let neonMiddleware: ((request: NextRequest) => Promise<Response>) | null = null;

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (request.method === 'GET' || request.method === 'HEAD') {
    const target = canonicalRedirect({ host: request.headers.get('host'), env: process.env.VERCEL_ENV, siteUrl: SITE_URL, path: pathname, search });
    if (target) return NextResponse.redirect(target, 308);
  }
  if (!refreshesSession(pathname)) return NextResponse.next();
  const neon = getNeonAuth();
  if (neon) {
    neonMiddleware ??= neon.middleware({ loginUrl: '/sign-in', publicRoutes: NEON_PASS_THROUGH });
    return neonMiddleware(request);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Every page (for the main-address redirect); files and assets are skipped.
    '/((?!api/|_next/static|_next/image|.*\\.[a-z0-9]+$).*)',
    '/api/me',
    '/api/academic/:path*',
    '/api/resources/:path*',
    '/api/notifications/:path*',
    '/api/settings/:path*',
    '/api/community/:path*',
    '/api/careers/:path*',
    '/api/admin/:path*',
  ],
};
