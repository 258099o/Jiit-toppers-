import { type NextRequest } from 'next/server';
import { getNeonAuth } from '@/lib/auth/neon';
import { updateSession } from '@/lib/supabase/proxy';

// Pages decide for themselves who may see them (signed-out visitors get a
// sign-in prompt, not a redirect), so every matched route is "public" to the
// Neon middleware. It still refreshes sessions and finishes Google sign-in.
const NEON_PASS_THROUGH = [
  '/', '/sign-in', '/auth', '/dashboard', '/academics', '/vault', '/exams', '/careers', '/campus',
  '/community', '/hackathons', '/notifications', '/settings', '/account', '/admin', '/api',
];
let neonMiddleware: ((request: NextRequest) => Promise<Response>) | null = null;

export async function proxy(request: NextRequest) {
  const neon = getNeonAuth();
  if (neon) {
    neonMiddleware ??= neon.middleware({ loginUrl: '/sign-in', publicRoutes: NEON_PASS_THROUGH });
    return neonMiddleware(request);
  }
  return updateSession(request);
}

// Refresh the auth session on every page and API route that reads or
// mutates per-user data. Static assets and public read-only APIs are excluded.
// Add new protected routes here before they serve private data.
export const config = {
  matcher: [
    '/',
    '/sign-in',
    '/auth/:path*',
    '/dashboard/:path*',
    '/academics/:path*',
    '/vault/:path*',
    '/exams/:path*',
    '/careers/:path*',
    '/campus/:path*',
    '/community/:path*',
    '/hackathons/:path*',
    '/notifications/:path*',
    '/settings/:path*',
    '/account/:path*',
    '/admin/:path*',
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
