import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { notify } from '@/lib/server/notify';
import { isId } from '@/lib/server/params';
import { acceptAnswerSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The thread author marks (or clears) the accepted answer. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, acceptAnswerSchema, 2_000);
  if (!parsed.ok) return parsed.response;

  try {
    const discussion = await prisma.discussion.findFirst({ where: { id, authorId: auth.user.id }, select: { id: true, title: true } });
    if (!discussion) return jsonNoStore({ error: 'NOT_FOUND' }, 404);

    const { replyId } = parsed.data;
    if (replyId) {
      const reply = await prisma.discussionReply.findFirst({ where: { id: replyId, discussionId: id, isHidden: false }, select: { authorId: true } });
      if (!reply) return jsonNoStore({ error: 'REPLY_NOT_FOUND' }, 404);
      await prisma.discussion.update({ where: { id }, data: { acceptedReplyId: replyId } });
      if (reply.authorId && reply.authorId !== auth.user.id) {
        await notify({ userId: reply.authorId, type: 'ACCEPTED_ANSWER', title: 'Your answer was accepted', body: discussion.title, href: `/community/${id}#reply-${replyId}` });
      }
    } else {
      await prisma.discussion.update({ where: { id }, data: { acceptedReplyId: null } });
    }
    return jsonNoStore({ acceptedReplyId: replyId });
  } catch {
    return databaseUnavailable();
  }
}
