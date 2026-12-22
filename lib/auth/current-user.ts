import 'server-only';

import { Prisma } from '@prisma/client';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { isCollegeEmail, parseDomains } from '@/lib/auth/college-email.mjs';
import { prisma } from '@/lib/prisma';
import { createClient } from '@/lib/supabase/server';

export type AppUserSummary = {
  id: string;
  email: string;
  name: string | null;
  role: 'STUDENT' | 'MODERATOR' | 'ADMIN';
  campusId: string | null;
  branchId: string | null;
  admissionYear: number | null;
  currentSemester: number | null;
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
  branchId: true,
  admissionYear: true,
  currentSemester: true,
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
 * Links a verified Supabase identity to its application User row.
 * Identity is keyed by the provider id; an email match alone never links accounts.
 */
export async function upsertAppUser(authUser: SupabaseUser): Promise<UpsertResult> {
  const email = authUser.email?.trim().toLowerCase();
  if (!email || !authUser.email_confirmed_at) {
    return { ok: false, status: 403, code: 'VERIFIED_EMAIL_REQUIRED' };
  }
  if (collegeEmailRequired() && !isCollegeEmail(email, collegeDomains())) {
    return { ok: false, status: 403, code: 'COLLEGE_EMAIL_REQUIRED' };
  }

  const rawName = authUser.user_metadata?.full_name ?? authUser.user_metadata?.name;
  const name = typeof rawName === 'string' ? rawName.trim().slice(0, 80) || null : null;

  try {
    const user = await prisma.user.upsert({
      where: { authProviderId: authUser.id },
      create: { authProviderId: authUser.id, email, name },
      // Do not overwrite a student's chosen display name with provider metadata.
      update: { email },
      select: appUserSelect,
    });
    return { ok: true, user };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { ok: false, status: 409, code: 'ACCOUNT_LINK_CONFLICT' };
    }
    return { ok: false, status: 503, code: 'DATABASE_UNAVAILABLE' };
  }
}

export async function requireAppUser(): Promise<CurrentAppUserResult> {
  const supabase = await createClient();
  if (!supabase) return { ok: false, status: 503, code: 'AUTH_NOT_CONFIGURED' };

  let authUser: SupabaseUser | null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      // Missing, expired or revoked sessions are all "sign in again" states.
      if (error.name === 'AuthSessionMissingError' || error.status === 401 || error.status === 403) {
        return { ok: false, status: 401, code: 'AUTH_REQUIRED' };
      }
      return { ok: false, status: 503, code: 'AUTH_UNAVAILABLE' };
    }
    authUser = data.user;
  } catch {
    return { ok: false, status: 503, code: 'AUTH_UNAVAILABLE' };
  }

  if (!authUser) return { ok: false, status: 401, code: 'AUTH_REQUIRED' };
  return upsertAppUser(authUser);
}

/** Admins manage published content; moderators may additionally moderate community content. */
export async function requireAdmin(): Promise<CurrentAppUserResult> {
  const result = await requireAppUser();
  if (!result.ok) return result;
  if (result.user.role !== 'ADMIN') return { ok: false, status: 403, code: 'FORBIDDEN' };
  return result;
}

export function isModerator(user: Pick<AppUserSummary, 'role'>) {
  return user.role === 'ADMIN' || user.role === 'MODERATOR';
}
