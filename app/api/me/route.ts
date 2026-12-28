import { type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import { appUserSelect } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { profileUpdateSchema } from '@/lib/validation/platform.mjs';
import { branchByCode } from '@/lib/study/branches.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  return jsonNoStore({ user: auth.user });
}

export async function PATCH(request: NextRequest) {
  if (!(await allowAsync('me:profile-update', request, 20, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, profileUpdateSchema, 8_000, 'INVALID_PROFILE');
  if (!parsed.ok) return parsed.response;

  const { name, bio, admissionYear, currentSemester, branchCode } = parsed.data;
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
    const user = await prisma.user.update({
      // Ownership: the row is always the caller's own, resolved from the session.
      where: { id: auth.user.id },
      data: {
        ...(name !== undefined && { name }),
        ...(bio !== undefined && { bio: bio || null }),
        ...(admissionYear !== undefined && { admissionYear }),
        ...(currentSemester !== undefined && { currentSemester }),
        ...(branchId !== undefined && { branchId }),
      },
      select: appUserSelect,
    });
    return jsonNoStore({ user });
  } catch {
    return databaseUnavailable();
  }
}
