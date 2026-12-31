import { type NextRequest } from 'next/server';
import { discussionVoteTotals } from '@/lib/community/discussion-votes';
import { studentDb } from '@/lib/db/as-student';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { isId } from '@/lib/server/params';
import { discussionVoteSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'community:post-vote', max: 60, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  const { id } = await params;
  if (!isId(id)) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
  const parsed = await parseBody(request, discussionVoteSchema, 1_000, 'INVALID_VOTE');
  if (!parsed.ok) return parsed.response;
  try {
    const discussion = await prisma.discussion.findFirst({ where: { id, isHidden: false }, select: { authorId: true } });
    if (!discussion) return jsonNoStore({ error: 'NOT_FOUND' }, 404);
    if (discussion.authorId === auth.user.id) return jsonNoStore({ error: 'OWN_POST', message: 'You cannot vote on your own post.' }, 403);
    const key = { userId: auth.user.id, discussionId: id };
    const value = parsed.data.value;
    const votes = studentDb(auth.user.id).discussionVote;
    if (value === 0) await votes.deleteMany({ where: key });
    else await votes.upsert({ where: { userId_discussionId: key }, create: { ...key, value }, update: { value } });
    const score = (await discussionVoteTotals([id])).get(id) ?? 0;
    return jsonNoStore({ score, value });
  } catch {
    return databaseUnavailable();
  }
}
