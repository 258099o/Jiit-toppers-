import { type NextRequest } from 'next/server';
import { isModerator } from '@/lib/auth/current-user';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { replyUpdateSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Context) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, replyUpdateSchema, 24_000, 'INVALID_REPLY');
  if (!parsed.ok) return parsed.response;

  try {
    const result = await prisma.discussionReply.updateMany({ where: { id, authorId: auth.user.id }, data: { body: parsed.data.body } });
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
    const reply = await prisma.discussionReply.findUnique({ where: { id }, select: { authorId: true } });
    if (!reply) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    const isAuthor = reply.authorId === auth.user.id;
    if (!isAuthor && !isModerator(auth.user)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    // acceptedReplyId is ON DELETE SET NULL, so an accepted answer can be removed safely.
    await prisma.discussionReply.delete({ where: { id } });
    if (!isAuthor) await audit(auth.user.id, 'REPLY_DELETED', 'DiscussionReply', id);
    return jsonNoStore({ deleted: true });
  } catch {
    return databaseUnavailable();
  }
}
