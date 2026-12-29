import 'server-only';

import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import { googlePhoto } from './google-photo.mjs';
import { getNeonAuth, neonAuthConfigured } from './neon';
import { TWO_FACTOR_COOKIE } from './two-factor-pass.mjs';

export type AuthProvider = 'neon';

/** The verified identity an auth provider vouches for. */
export type AuthIdentity = {
  /** Stable provider user id; links to User.authProviderId. */
  id: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  /** The Google profile photo's address. Shown to the student only, never stored. */
  photo: string | null;
};

export type IdentityResult =
  | { kind: 'unconfigured' }
  | { kind: 'signed-out'; expired: boolean }
  | { kind: 'unavailable' }
  | { kind: 'ok'; identity: AuthIdentity };

/** Neon Auth (managed Better Auth) is the only sign-in provider. */
export function activeAuthProvider(): AuthProvider | null {
  return neonAuthConfigured() ? 'neon' : null;
}

function cleanName(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 80) || null : null;
}

/** Identity always comes from the provider, never from raw cookies. */
export async function getIdentity(): Promise<IdentityResult> {
  const provider = activeAuthProvider();
  if (!provider) return { kind: 'unconfigured' };

  const auth = getNeonAuth();
  if (!auth) return { kind: 'unconfigured' };

  // Fast-path: if the request carries no session cookie at all, skip remote auth lookup.
  try {
    const store = await cookies();
    const hasSessionCookie = store.getAll().some(cookie => isAuthCookie(cookie.name));
    if (!hasSessionCookie) return { kind: 'signed-out', expired: false };
  } catch {
    // Fall through if called outside a Next.js request context.
  }

  try {
    const { data, error } = await auth.getSession();
    if (error) {
      const status = (error as { status?: number }).status;
      return status === 401 || status === 403 ? { kind: 'signed-out', expired: true } : { kind: 'unavailable' };
    }
    const user = data?.user;
    if (!user) return { kind: 'signed-out', expired: false };
    return {
      kind: 'ok',
      identity: { id: user.id, email: user.email ?? null, emailVerified: Boolean(user.emailVerified), name: cleanName(user.name), photo: googlePhoto(user.image) },
    };
  } catch {
    return { kind: 'unavailable' };
  }
}

/** Ends this browser's session with whichever provider issued it. */
export async function signOutCurrent() {
  const provider = activeAuthProvider();
  try {
    if (provider === 'neon') await getNeonAuth()?.signOut();
  } catch {
    // Callers clear local cookies regardless.
  }
}

/** Revokes every session of the signed-in user. Returns false if the provider refused. */
export async function signOutEverywhere(): Promise<boolean> {
  const provider = activeAuthProvider();
  try {
    if (provider === 'neon') {
      const auth = getNeonAuth();
      if (!auth) return false;
      const { error } = await auth.revokeSessions();
      if (error) return false;
      await auth.signOut();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/** Cookie names each provider sets, for clearing on sign-out. */
export function isAuthCookie(name: string) {
  return (
    name.includes('better-auth') ||
    name.includes('neon-auth') ||
    name.includes('neon_auth')
  );
}

/**
 * Removes every sign-in cookie from this browser. Browsers ignore changes to a
 * `__Secure-` cookie that do not say Secure themselves, so a bare delete would
 * leave the student signed in.
 */
export function clearSignInCookies(request: NextRequest, response: NextResponse) {
  for (const { name } of request.cookies.getAll()) {
    if (isAuthCookie(name) || name === TWO_FACTOR_COOKIE) response.cookies.set(name, '', { path: '/', maxAge: 0, httpOnly: true, secure: true, sameSite: 'lax' });
  }
}
