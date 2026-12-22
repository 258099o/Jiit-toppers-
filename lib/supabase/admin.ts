import 'server-only';

import { getSupabaseConfig } from './config';

/**
 * Optional server-only Supabase admin access. SUPABASE_SECRET_KEY must never
 * use a NEXT_PUBLIC_ prefix and is read only on the server.
 */
function getSecretKey() {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  return key ? key : null;
}

export function isAuthAdminConfigured() {
  return Boolean(getSupabaseConfig() && getSecretKey());
}

/** Deletes the Supabase Auth identity. Returns false when unconfigured or on failure. */
export async function deleteAuthUser(authUserId: string): Promise<boolean> {
  const config = getSupabaseConfig();
  const key = getSecretKey();
  if (!config || !key) return false;

  // New `sb_secret_` keys go in the apikey header; legacy service-role JWTs also need a bearer token.
  const headers: Record<string, string> = { apikey: key };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;

  try {
    const response = await fetch(`${config.url}/auth/v1/admin/users/${encodeURIComponent(authUserId)}`, {
      method: 'DELETE',
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok || response.status === 404;
  } catch {
    return false;
  }
}
