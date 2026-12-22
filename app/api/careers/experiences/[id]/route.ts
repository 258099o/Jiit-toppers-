import { type NextRequest } from 'next/server';
import { isModerator } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit, notify } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { experienceReviewSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true, role: 'MODERATOR' });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, experienceReviewSchema, 2_000);
  if (!parsed.ok) return parsed.response;
  const approve = parsed.data.action === 'APPROVE';

  try {
    const existing = await prisma.placementExperience.findUnique({ where: { id }, select: { authorId: true, title: true } });
    if (!existing) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    await prisma.placementExperience.update({
      where: { id },
      data: { isApproved: approve, rejectionNote: approve ? null : parsed.data.note, reviewedAt: new Date() },
    });
    await audit(auth.user.id, approve ? 'EXPERIENCE_APPROVED' : 'EXPERIENCE_REJECTED', 'PlacementExperience', id);
    if (existing.authorId) {
      await notify({
        userId: existing.authorId,
        type: 'MODERATION',
        title: approve ? 'Your interview experience is now public' : 'Your interview experience was not approved',
        body: approve ? existing.title : parsed.data.note ?? existing.title,
        href: '/careers?tab=experiences',
      });
    }
    return jsonNoStore({ reviewed: true });
  } catch {
    return databaseUnavailable();
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  try {
    const existing = await prisma.placementExperience.findUnique({ where: { id }, select: { authorId: true } });
    if (!existing) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    const isAuthor = existing.authorId === auth.user.id;
    if (!isAuthor && !isModerator(auth.user)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    await prisma.placementExperience.delete({ where: { id } });
    if (!isAuthor) await audit(auth.user.id, 'EXPERIENCE_DELETED', 'PlacementExperience', id);
    return jsonNoStore({ deleted: true });
  } catch {
    return databaseUnavailable();
  }
}
