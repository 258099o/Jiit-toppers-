import 'server-only';

import { createNeonAuth } from '@neon/auth/next/server';

/**
 * Neon Auth (managed Better Auth). Users and sessions live in the `neon_auth`
 * schema of the app database; the browser only talks to our own
 * /api/auth/* proxy, never to the auth host directly.
 */
export function neonAuthConfigured() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL?.trim();
  const secret = process.env.NEON_AUTH_COOKIE_SECRET ?? '';
  return Boolean(baseUrl && baseUrl.startsWith('https://') && secret.length >= 32);
}

type NeonAuth = ReturnType<typeof createNeonAuth>;
let instance: NeonAuth | null = null;

export function getNeonAuth(): NeonAuth | null {
  if (!neonAuthConfigured()) return null;
  instance ??= createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!.trim(),
    cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
    logLevel: 'warn',
  });
  return instance;
}
