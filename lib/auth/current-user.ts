import 'server-only';

import { Prisma } from '@prisma/client';
import { atLeast, type Role } from '@/lib/auth/roles.mjs';
import { isCollegeEmail, parseDomains } from '@/lib/auth/college-email.mjs';
import { prisma } from '@/lib/prisma';
import { getIdentity, type AuthIdentity } from '@/lib/auth/identity';
import { twoFactorPending } from '@/lib/auth/two-factor';

export type AppUserSummary = {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  campusId: string | null;
  campus: { code: string; name: string } | null;
  branchId: string | null;
  branch: { code: string; name: string } | null;
  admissionYear: number | null;
  currentSemester: number | null;
  batch: string | null;
  bio: string | null;
  createdAt: Date;
};

export type CurrentAppUserErrorCode =
  | 'AUTH_REQUIRED'
  | 'VERIFIED_EMAIL_REQUIRED'
  | 'COLLEGE_EMAIL_REQUIRED'
  | 'ACCOUNT_LINK_CONFLICT'
  | 'AUTH_NOT_CONFIGURED'
  | 'AUTH_UNAVAILABLE'
  | 'DATABASE_UNAVAILABLE'
  | 'TWO_FACTOR_REQUIRED'
  | 'FORBIDDEN';

export type CurrentAppUserResult =
  | { ok: true; user: AppUserSummary }
  | { ok: false; status: 401 | 403 | 409 | 503; code: CurrentAppUserErrorCode };

export const appUserSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  campusId: true,
  campus: { select: { code: true, name: true } },
  branchId: true,
  branch: { select: { code: true, name: true } },
  admissionYear: true,
  currentSemester: true,
  batch: true,
  bio: true,
  createdAt: true,
} as const;

type UpsertResult =
  | { ok: true; user: AppUserSummary }
  | { ok: false; status: 403 | 409 | 503; code: 'VERIFIED_EMAIL_REQUIRED' | 'COLLEGE_EMAIL_REQUIRED' | 'ACCOUNT_LINK_CONFLICT' | 'DATABASE_UNAVAILABLE' };

/** When NEXT_PUBLIC_COLLEGE_EMAIL_ONLY is "true", only verified college addresses get an account. */
export function collegeEmailRequired() {
  return process.env.NEXT_PUBLIC_COLLEGE_EMAIL_ONLY === 'true';
}

export function collegeDomains() {
  return parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS);
}

/**
 * Links a verified provider identity to its application User row.
 * Identity is keyed by the provider id; an email match alone never links accounts.
 */
export async function upsertAppUser(identity: AuthIdentity): Promise<UpsertResult> {
  const email = identity.email?.trim().toLowerCase();
  if (!email || !identity.emailVerified) {
    return { ok: false, status: 403, code: 'VERIFIED_EMAIL_REQUIRED' };
  }
  if (collegeEmailRequired() && !isCollegeEmail(email, collegeDomains())) {
    return { ok: false, status: 403, code: 'COLLEGE_EMAIL_REQUIRED' };
  }

  const name = identity.name;

  try {
    const byProvider = { where: { authProviderId: identity.id }, select: appUserSelect };
    let user = await prisma.user.findUnique(byProvider);
    if (!user) {
      // A first visit sends several requests at once; one creates the row and the rest find it.
      await prisma.user.createMany({ data: [{ authProviderId: identity.id, email, name }], skipDuplicates: true });
      user = await prisma.user.findUnique(byProvider);
      // Still missing: the address belongs to an account from another provider id.
      if (!user) return { ok: false, status: 409, code: 'ACCOUNT_LINK_CONFLICT' };
    } else if (user.email !== email) {
      user = await prisma.user.update({ ...byProvider, data: { email } });
    }
    // An account made with an email code has no name; take it from a later
    // Google sign-in, but never replace one the student chose.
    if (!user.name && name) {
      const named = await prisma.user.update({ where: { id: user.id }, data: { name }, select: appUserSelect });
      return { ok: true, user: named };
    }
    return { ok: true, user };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { ok: false, status: 409, code: 'ACCOUNT_LINK_CONFLICT' };
    }
    return { ok: false, status: 503, code: 'DATABASE_UNAVAILABLE' };
  }
}

/** `beforeSecondStep` lets in an account that still owes its two-factor code: only for the route that checks it. */
export async function requireAppUser({ beforeSecondStep = false } = {}): Promise<CurrentAppUserResult> {
  const result = await getIdentity();
  if (result.kind === 'unconfigured') return { ok: false, status: 503, code: 'AUTH_NOT_CONFIGURED' };
  if (result.kind === 'unavailable') return { ok: false, status: 503, code: 'AUTH_UNAVAILABLE' };
  // Missing, expired or revoked sessions are all "sign in again" states.
  if (result.kind === 'signed-out') return { ok: false, status: 401, code: 'AUTH_REQUIRED' };
  const linked = await upsertAppUser(result.identity);
  if (!linked.ok || beforeSecondStep) return linked;
  try {
    if (await twoFactorPending(linked.user.id)) return { ok: false, status: 403, code: 'TWO_FACTOR_REQUIRED' };
  } catch {
    return { ok: false, status: 503, code: 'DATABASE_UNAVAILABLE' };
  }
  return linked;
}

/** Admins manage published content; moderators may additionally moderate community content. */
export async function requireAdmin(): Promise<CurrentAppUserResult> {
  const result = await requireAppUser();
  if (!result.ok) return result;
  if (result.user.role !== 'ADMIN') return { ok: false, status: 403, code: 'FORBIDDEN' };
  return result;
}

export function isModerator(user: Pick<AppUserSummary, 'role'>) {
  return atLeast(user.role, 'MODERATOR');
}

/** Links from contributors and above are listed without waiting for review. */
export function isTrustedContributor(user: Pick<AppUserSummary, 'role'>) {
  return atLeast(user.role, 'CONTRIBUTOR');
}
