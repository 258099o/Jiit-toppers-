import 'server-only';

import { cache } from 'react';
import { getSupabaseConfig } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { isCollegeEmail, parseDomains } from './college-email.mjs';
import { upsertAppUser, type AppUserSummary } from './current-user';

export type ViewerState = 'unconfigured' | 'unavailable' | 'signed-out' | 'signed-in';
export type ViewerProblem = null | 'VERIFIED_EMAIL_REQUIRED' | 'COLLEGE_EMAIL_REQUIRED' | 'DATABASE_UNAVAILABLE' | 'ACCOUNT_LINK_CONFLICT' | 'SESSION_EXPIRED';

export type Viewer = {
  state: ViewerState;
  email: string | null;
  user: AppUserSummary | null;
  problem: ViewerProblem;
};

/**
 * Request-scoped identity for Server Components. One Supabase round-trip per
 * request (deduplicated with React cache), then links the app user row.
 * Never trusts raw cookies: identity always comes from `auth.getUser()`.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  if (!getSupabaseConfig()) return { state: 'unconfigured', email: null, user: null, problem: null };

  const supabase = await createClient();
  if (!supabase) return { state: 'unconfigured', email: null, user: null, problem: null };

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return { state: 'signed-out', email: null, user: null, problem: null };

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      const expired = !error || error.name === 'AuthSessionMissingError' || error.status === 401 || error.status === 403;
      return expired
        ? { state: 'signed-out', email: null, user: null, problem: 'SESSION_EXPIRED' }
        : { state: 'unavailable', email: null, user: null, problem: null };
    }

    const email = data.user.email ?? null;
    const linked = await upsertAppUser(data.user);
    if (!linked.ok) return { state: 'signed-in', email, user: null, problem: linked.code };
    return { state: 'signed-in', email, user: linked.user, problem: null };
  } catch {
    return { state: 'unavailable', email: null, user: null, problem: null };
  }
});

export type ShellViewer = {
  state: ViewerState;
  email: string | null;
  name: string | null;
  role: AppUserSummary['role'] | null;
  userId: string | null;
  /** Signed in with a verified college (JIIT) address. */
  college: boolean;
};

export function toShellViewer(viewer: Viewer): ShellViewer {
  return {
    state: viewer.state,
    email: viewer.email,
    name: viewer.user?.name ?? null,
    role: viewer.user?.role ?? null,
    userId: viewer.user?.id ?? null,
    college: isCollegeEmail(viewer.email, parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS)),
  };
}
