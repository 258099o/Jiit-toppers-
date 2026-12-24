import { NextResponse, type NextRequest } from 'next/server';
import { isAuthCookie, signOutCurrent } from '@/lib/auth/identity';

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const idle = form?.get('reason') === 'idle';
  await signOutCurrent();
  const response = NextResponse.redirect(new URL(idle ? '/?account=idle' : '/', request.url), { status: 303 });
  for (const cookie of request.cookies.getAll()) {
    if (isAuthCookie(cookie.name)) response.cookies.delete(cookie.name);
  }
  return response;
}
