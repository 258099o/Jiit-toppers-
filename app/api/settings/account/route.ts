import { type NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { deleteAuthUser, isAuthAdminConfigured } from '@/lib/supabase/admin';
import { activeAuthProvider, isAuthCookie, signOutCurrent } from '@/lib/auth/identity';
import { getNeonAuth } from '@/lib/auth/neon';
import { deleteAccountSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Permanently deletes the caller's account. Private records (academics,
 * applications, resumes, preferences, notifications) cascade; public posts
 * remain but lose their author link.
 */
export async function DELETE(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, deleteAccountSchema, 2_000, 'CONFIRMATION_REQUIRED');
  if (!parsed.ok) return parsed.response;

  let authProviderId: string | null = null;
  try {
    const user = await prisma.user.findUnique({ where: { id: auth.user.id }, select: { authProviderId: true } });
    authProviderId = user?.authProviderId ?? null;
    // Stored private import files would need storage cleanup first; none are stored today.
    const stored = await prisma.academicImport.count({ where: { userId: auth.user.id, storageKey: { not: null } } });
    if (stored > 0) return jsonNoStore({ error: 'STORAGE_CLEANUP_REQUIRED' }, 409);
    await prisma.user.delete({ where: { id: auth.user.id } });
  } catch {
    return databaseUnavailable();
  }

  let authDeleted = false;
  if (activeAuthProvider() === 'neon') {
    // The signed-in user deletes their own identity; Neon may refuse a stale session.
    try {
      const { error } = await getNeonAuth()!.deleteUser({});
      authDeleted = !error;
    } catch {
      authDeleted = false;
    }
  } else if (authProviderId && isAuthAdminConfigured()) {
    authDeleted = await deleteAuthUser(authProviderId);
  }
  await signOutCurrent();

  const response = NextResponse.json(
    { deleted: true, authIdentityDeleted: authDeleted },
    { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
  );
  for (const cookie of request.cookies.getAll()) {
    if (isAuthCookie(cookie.name)) response.cookies.delete(cookie.name);
  }
  return response;
}
