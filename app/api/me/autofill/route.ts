import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { appUserSelect } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { allowAsync } from '@/lib/server/ip-throttle';
import { cleanPersonName } from '@/lib/profile/autofill.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const autofillSchema = z.object({
  name: z.string().max(120).optional(),
  currentSemester: z.number().int().min(1).max(10).optional(),
}).strict();

/**
 * Fills profile fields the student hasn't set yet from what sign-in or their
 * own JIIT portal session already told the browser. It never overwrites a
 * value: anything the student typed stays.
 */
export async function POST(request: NextRequest) {
  if (!(await allowAsync('me:autofill', request, 20, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, autofillSchema, 2_000, 'INVALID_PROFILE');
  if (!parsed.ok) return parsed.response;

  const data: { name?: string; currentSemester?: number } = {};
  const name = parsed.data.name ? cleanPersonName(parsed.data.name) : '';
  if (name && !auth.user.name) data.name = name;
  if (parsed.data.currentSemester && auth.user.currentSemester == null) data.currentSemester = parsed.data.currentSemester;
  const filled = Object.keys(data);
  if (!filled.length) return jsonNoStore({ filled });

  try {
    // Ownership: the row is always the caller's own; the where clause re-checks
    // emptiness so a value saved in the meantime is never replaced.
    const result = await prisma.user.updateMany({
      where: { id: auth.user.id, ...(data.name ? { name: null } : {}), ...(data.currentSemester ? { currentSemester: null } : {}) },
      data,
    });
    if (!result.count) return jsonNoStore({ filled: [] });
    const user = await prisma.user.findUnique({ where: { id: auth.user.id }, select: appUserSelect });
    return jsonNoStore({ filled, user });
  } catch {
    return databaseUnavailable();
  }
}
