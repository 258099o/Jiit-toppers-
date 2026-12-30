import { type NextRequest } from 'next/server';
import { appUserSelect } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { profileUpdateSchema } from '@/lib/validation/platform.mjs';
import { branchByCode } from '@/lib/study/branches.mjs';
import { CAMPUSES } from '@/lib/study/campuses.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  return jsonNoStore({ user: auth.user });
}

export async function PATCH(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'me:profile-update', max: 20, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, profileUpdateSchema, 8_000, 'INVALID_PROFILE');
  if (!parsed.ok) return parsed.response;

  const { name, bio, admissionYear, currentSemester, branchCode, campusCode, batch } = parsed.data;
  try {
    // Branch rows come from the official list and are created the first time someone picks one.
    let branchId: string | null | undefined;
    if (branchCode === null) branchId = null;
    else if (branchCode !== undefined) {
      const info = branchByCode(branchCode);
      if (!info) return jsonNoStore({ error: 'INVALID_PROFILE' }, 400);
      const branch = await prisma.branch.upsert({ where: { code: info.code }, update: {}, create: { code: info.code, name: info.name }, select: { id: true } });
      branchId = branch.id;
    }
    let campusId: string | null | undefined;
    if (campusCode === null) campusId = null;
    else if (campusCode !== undefined) {
      const { code, name: campusName } = CAMPUSES.find(campus => campus.code === campusCode)!;
      campusId = (await prisma.campus.upsert({ where: { code }, update: {}, create: { code, name: campusName }, select: { id: true } })).id;
    }
    const user = await prisma.user.update({
      // Ownership: the row is always the caller's own, resolved from the session.
      where: { id: auth.user.id },
      data: {
        ...(name !== undefined && { name }),
        ...(bio !== undefined && { bio: bio || null }),
        ...(admissionYear !== undefined && { admissionYear }),
        ...(currentSemester !== undefined && { currentSemester }),
        ...(batch !== undefined && { batch }),
        ...(branchId !== undefined && { branchId }),
        ...(campusId !== undefined && { campusId }),
      },
      select: appUserSelect,
    });
    return jsonNoStore({ user });
  } catch {
    return databaseUnavailable();
  }
}
