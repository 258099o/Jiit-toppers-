import { NextResponse, type NextRequest } from 'next/server';
import { isAuthCookie, signOutCurrent } from '@/lib/auth/identity';

export async function POST(request: NextRequest) {
  await signOutCurrent();
  const response = NextResponse.redirect(new URL('/', request.url), { status: 303 });
  for (const cookie of request.cookies.getAll()) {
    if (isAuthCookie(cookie.name)) response.cookies.delete(cookie.name);
  }
  return response;
}
