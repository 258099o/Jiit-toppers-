import { type NextRequest } from 'next/server';
import { isModerator } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { discussionUpdateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, discussionUpdateSchema, 40_000, 'INVALID_DISCUSSION');
  if (!parsed.ok) return parsed.response;

  try {
    // Only the author may edit their own thread.
    const result = await prisma.discussion.updateMany({
      where: { id, authorId: auth.user.id },
      data: parsed.data,
    });
    if (result.count === 0) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return jsonNoStore({ updated: true });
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
    const discussion = await prisma.discussion.findUnique({ where: { id }, select: { authorId: true } });
    if (!discussion) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    const isAuthor = discussion.authorId === auth.user.id;
    if (!isAuthor && !isModerator(auth.user)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);

    await prisma.$transaction([
      // Clear the accepted-answer link first so reply deletion cannot violate the FK.
      prisma.discussion.update({ where: { id }, data: { acceptedReplyId: null } }),
      prisma.discussion.delete({ where: { id } }),
    ]);
    if (!isAuthor) await audit(auth.user.id, 'DISCUSSION_DELETED', 'Discussion', id);
    return jsonNoStore({ deleted: true });
  } catch {
    return databaseUnavailable();
  }
}
