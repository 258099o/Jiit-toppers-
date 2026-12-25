import type { NextRequest } from 'next/server';

export function isHttpsRequest(request: NextRequest): boolean {
  if (process.env.NODE_ENV === 'production') return true;
  if (request.nextUrl.protocol === 'https:') return true;
  const forwarded = request.headers.get('x-forwarded-proto');
  return typeof forwarded === 'string' && forwarded.split(',')[0].trim() === 'https';
}

export function secureCookieOptions(
  request: NextRequest,
  options: { maxAge: number; sameSite?: 'strict' | 'lax' },
) {
  return {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: options.sameSite ?? ('lax' as const),
    path: '/',
    maxAge: options.maxAge,
  };
}
