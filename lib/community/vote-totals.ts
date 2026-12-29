import 'server-only';

import { prisma } from '@/lib/prisma';
import { replyIdOf, replyVoteId } from './votes.mjs';

/** How many students found each reply helpful. Only totals leave this function, never who voted. */
export async function replyVoteTotals(replyIds: string[]): Promise<Map<string, number>> {
  if (!replyIds.length) return new Map();
  const rows = await prisma.vaultVote.groupBy({ by: ['itemId'], where: { itemId: { in: replyIds.map(replyVoteId) } }, _count: { _all: true } });
  return new Map(rows.map(row => [replyIdOf(row.itemId) ?? '', row._count._all]));
}
