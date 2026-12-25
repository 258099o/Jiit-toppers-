import { type NextRequest } from 'next/server';
import { allowAsync } from '@/lib/server/ip-throttle';
import { databaseUnavailable, guard, isRecordNotFound, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { audit, notify } from '@/lib/server/notify';
import { moderationSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Moderators hide or restore threads and replies. Hidden content stays visible to its author. */
export async function POST(request: NextRequest) {
  if (!(await allowAsync('community:moderate', request, 30, 60000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true, role: 'MODERATOR' });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, moderationSchema, 4_000, 'INVALID_MODERATION');
  if (!parsed.ok) return parsed.response;
  const { targetType, targetId, action, reason } = parsed.data;
  const hide = action === 'HIDE';

  try {
    let authorId: string | null = null;
    let href = '/community';
    if (targetType === 'DISCUSSION') {
      const row = await prisma.discussion.update({
        where: { id: targetId },
        data: { isHidden: hide, hiddenReason: hide ? reason : null },
        select: { authorId: true, id: true },
      });
      authorId = row.authorId;
      href = `/community/${row.id}`;
    } else {
      const row = await prisma.discussionReply.update({
        where: { id: targetId },
        data: { isHidden: hide, hiddenReason: hide ? reason : null },
        select: { authorId: true, discussionId: true, id: true },
      });
      authorId = row.authorId;
      href = `/community/${row.discussionId}#reply-${row.id}`;
      if (hide) await prisma.discussion.updateMany({ where: { id: row.discussionId, acceptedReplyId: row.id }, data: { acceptedReplyId: null } });
    }

    if (hide) {
      const target = targetType === 'DISCUSSION' ? { discussionId: targetId } : { replyId: targetId };
      await prisma.discussionReport.updateMany({ where: { ...target, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedById: auth.user.id } });
    }
    await audit(auth.user.id, hide ? 'CONTENT_HIDDEN' : 'CONTENT_RESTORED', targetType, targetId, { reason });
    if (authorId && authorId !== auth.user.id) {
      await notify({
        userId: authorId,
        type: 'MODERATION',
        title: hide ? `Your ${targetType === 'DISCUSSION' ? 'thread' : 'reply'} was hidden by a moderator` : `Your ${targetType === 'DISCUSSION' ? 'thread' : 'reply'} was restored`,
        body: reason,
        href,
      });
    }
    return jsonNoStore({ ok: true });
  } catch (error) {
    if (isRecordNotFound(error)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    return databaseUnavailable();
  }
}
