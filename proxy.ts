import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

// Refresh the Supabase session on every page and API route that reads or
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
