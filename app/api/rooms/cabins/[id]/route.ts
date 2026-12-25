import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, isRecordNotFound, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const reviewSchema = z.object({ action: z.enum(['APPROVE', 'REJECT']) }).strict();

/** A moderator approves or rejects a suggested cabin. Approving one replaces the teacher's older cabin. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await allowAsync('cabins-review', request, 20, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true, role: 'MODERATOR' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, reviewSchema, 500);
  if (!parsed.ok) return parsed.response;
  const approve = parsed.data.action === 'APPROVE';
  try {
    const row = await prisma.teacherCabin.update({
      where: { id },
      data: { status: approve ? 'APPROVED' : 'REJECTED', reviewedAt: new Date(), reviewedById: auth.user.id },
      select: { campus: true, teacherKey: true },
    });
    if (approve) {
      await prisma.teacherCabin.updateMany({
        where: { campus: row.campus, teacherKey: row.teacherKey, status: 'APPROVED', id: { not: id } },
        data: { status: 'REMOVED' },
      });
    }
    await audit(auth.user.id, approve ? 'CABIN_APPROVED' : 'CABIN_REJECTED', 'TeacherCabin', id);
    return jsonNoStore({ reviewed: true });
  } catch (error) {
    if (isRecordNotFound(error)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return databaseUnavailable();
  }
}
