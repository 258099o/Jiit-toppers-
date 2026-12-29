import 'server-only';

import { cache } from 'react';
import { getIdentity } from './identity';
import { isCollegeEmail, parseDomains } from './college-email.mjs';
import { upsertAppUser, type AppUserSummary } from './current-user';
import { twoFactorPending } from './two-factor';

export type ViewerState = 'unconfigured' | 'unavailable' | 'signed-out' | 'signed-in';
export type ViewerProblem = null | 'VERIFIED_EMAIL_REQUIRED' | 'COLLEGE_EMAIL_REQUIRED' | 'DATABASE_UNAVAILABLE' | 'ACCOUNT_LINK_CONFLICT' | 'SESSION_EXPIRED' | 'TWO_FACTOR_REQUIRED';

export type Viewer = {
  state: ViewerState;
  email: string | null;
  user: AppUserSummary | null;
  problem: ViewerProblem;
  photo?: string | null;
};

/**
 * Request-scoped identity for Server Components: one provider round-trip per
 * request (deduplicated with React cache), then links the app user row.
 * Never trusts raw cookies: identity always comes from the auth provider.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  const result = await getIdentity();
  if (result.kind === 'unconfigured') return { state: 'unconfigured', email: null, user: null, problem: null };
  if (result.kind === 'unavailable') return { state: 'unavailable', email: null, user: null, problem: null };
  if (result.kind === 'signed-out') return { state: 'signed-out', email: null, user: null, problem: result.expired ? 'SESSION_EXPIRED' : null };

  const email = result.identity.email;
  const linked = await upsertAppUser(result.identity);
  if (!linked.ok) return { state: 'signed-in', email, user: null, problem: linked.code };
  try {
    if (await twoFactorPending(linked.user.id)) return { state: 'signed-in', email, user: null, problem: 'TWO_FACTOR_REQUIRED' };
  } catch {
    return { state: 'signed-in', email, user: null, problem: 'DATABASE_UNAVAILABLE' };
  }
  return { state: 'signed-in', email, user: linked.user, problem: null, photo: result.identity.photo };
});

export type ShellViewer = {
  state: ViewerState;
  email: string | null;
  name: string | null;
  role: AppUserSummary['role'] | null;
  userId: string | null;
  /** Signed in with a verified college (JIIT) address. */
  college: boolean;
  photo: string | null;
};

export function toShellViewer(viewer: Viewer): ShellViewer {
  return {
    state: viewer.state,
    email: viewer.email,
    name: viewer.user?.name ?? null,
    role: viewer.user?.role ?? null,
    userId: viewer.user?.id ?? null,
    college: isCollegeEmail(viewer.email, parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS)),
    photo: viewer.photo ?? null,
  };
}
