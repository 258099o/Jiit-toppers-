import 'server-only';

import { getSupabaseConfig } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { getNeonAuth, neonAuthConfigured } from './neon';

export type AuthProvider = 'neon' | 'supabase';

/** The verified identity an auth provider vouches for. */
export type AuthIdentity = {
  /** Stable provider user id; links to User.authProviderId. */
  id: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
};

export type IdentityResult =
  | { kind: 'unconfigured' }
  | { kind: 'signed-out'; expired: boolean }
  | { kind: 'unavailable' }
  | { kind: 'ok'; identity: AuthIdentity };

/** Neon Auth wins when both are configured; Supabase stays supported. */
export function activeAuthProvider(): AuthProvider | null {
  if (neonAuthConfigured()) return 'neon';
  if (getSupabaseConfig()) return 'supabase';
  return null;
}

function cleanName(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 80) || null : null;
}

/** Identity always comes from the provider, never from raw cookies. */
export async function getIdentity(): Promise<IdentityResult> {
  const provider = activeAuthProvider();
  if (!provider) return { kind: 'unconfigured' };

  if (provider === 'neon') {
    const auth = getNeonAuth();
    if (!auth) return { kind: 'unconfigured' };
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
        identity: { id: user.id, email: user.email ?? null, emailVerified: Boolean(user.emailVerified), name: cleanName(user.name) },
      };
    } catch {
      return { kind: 'unavailable' };
    }
  }

  const supabase = await createClient();
  if (!supabase) return { kind: 'unconfigured' };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return { kind: 'signed-out', expired: false };
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      const expired = !error || error.name === 'AuthSessionMissingError' || error.status === 401 || error.status === 403;
      return expired ? { kind: 'signed-out', expired: true } : { kind: 'unavailable' };
    }
    const meta = data.user.user_metadata ?? {};
    return {
      kind: 'ok',
      identity: {
        id: data.user.id,
        email: data.user.email ?? null,
        emailVerified: Boolean(data.user.email_confirmed_at),
        name: cleanName(meta.full_name ?? meta.name),
      },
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
    if (provider === 'supabase') {
      const supabase = await createClient();
      const { data } = (await supabase?.auth.getClaims()) ?? { data: null };
      if (data?.claims) await supabase?.auth.signOut();
    }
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
    if (provider === 'supabase') {
      const supabase = await createClient();
      if (!supabase) return false;
      const { error } = await supabase.auth.signOut({ scope: 'global' });
      return !error;
    }
  } catch {
    return false;
  }
  return false;
}

/** Cookie names each provider sets, for clearing on sign-out. */
export function isAuthCookie(name: string) {
  return name.startsWith('sb-') || name.includes('better-auth') || name.startsWith('__Secure-neon-auth') || name.startsWith('neon-auth') || name.startsWith('__Secure-better-auth');
}
