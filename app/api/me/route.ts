import { type NextRequest } from 'next/server';
import { appUserSelect } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { profileUpdateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  return jsonNoStore({ user: auth.user });
}

export async function PATCH(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;

  const parsed = await parseBody(request, profileUpdateSchema, 8_000, 'INVALID_PROFILE');
  if (!parsed.ok) return parsed.response;

  const { name, bio, admissionYear, currentSemester } = parsed.data;
  try {
    const user = await prisma.user.update({
      // Ownership: the row is always the caller's own, resolved from the session.
      where: { id: auth.user.id },
      data: {
        ...(name !== undefined && { name }),
        ...(bio !== undefined && { bio: bio || null }),
        ...(admissionYear !== undefined && { admissionYear }),
        ...(currentSemester !== undefined && { currentSemester }),
      },
      select: appUserSelect,
    });
    return jsonNoStore({ user });
  } catch {
    return databaseUnavailable();
  }
}
