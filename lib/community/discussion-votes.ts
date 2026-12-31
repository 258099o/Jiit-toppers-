import 'server-only';
import { prisma } from '@/lib/prisma';
import { studentDb } from '@/lib/db/as-student';

export async function discussionVoteTotals(ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const totals = await prisma.discussionVote.groupBy({ by: ['discussionId'], where: { discussionId: { in: ids } }, _sum: { value: true } });
  return new Map(totals.map(row => [row.discussionId, row._sum.value ?? 0]));
}

/** Only aggregate scores and the signed-in student's own vote leave the server. */
export async function loadDiscussionVotes(ids: string[], userId?: string | null) {
  const [scores, own] = await Promise.all([
    discussionVoteTotals(ids),
    ids.length && userId ? studentDb(userId).discussionVote.findMany({ where: { discussionId: { in: ids } }, select: { discussionId: true, value: true } }) : [],
  ]);
  return { scores, mine: new Map(own.map(row => [row.discussionId, row.value as -1 | 1])) };
}
