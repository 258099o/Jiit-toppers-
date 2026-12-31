import 'server-only';

import { Prisma, type DiscussionCategory } from '@prisma/client';
import { isDatabaseConfigured, prisma } from '@/lib/prisma';
import { DISCUSSION_CATEGORIES } from '@/lib/validation/platform.mjs';
import { isCollegeEmail, parseDomains } from '@/lib/auth/college-email.mjs';

export const PAGE_SIZE = 15;
export type CommunitySort = 'active' | 'new' | 'unanswered' | 'unreplied' | 'trending';

// The email is read only to work out the "JIIT verified" flag and is never returned.
const authorSelect = { id: true, name: true, role: true, email: true } as const;
type RawAuthor = { id: string; name: string | null; role: string; email: string | null } | null;
const domains = () => parseDomains(process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS);
function publicAuthor<T extends RawAuthor>(author: T) {
  if (!author) return null;
  const { email, ...rest } = author;
  return { ...rest, college: isCollegeEmail(email, domains()) };
}

export function parseCategory(value: string | undefined): DiscussionCategory | undefined {
  const upper = value?.toUpperCase();
  return (DISCUSSION_CATEGORIES as readonly string[]).includes(upper ?? '') ? (upper as DiscussionCategory) : undefined;
}

export async function listDiscussions(options: { category?: DiscussionCategory; q?: string; tag?: string; sort: CommunitySort; page: number; includeHidden: boolean }) {
  if (!isDatabaseConfigured()) return null;
  const since = new Date(Date.now() - 7 * 86_400_000);
  const where: Prisma.DiscussionWhereInput = {
    ...(options.sort === 'trending' ? { createdAt: { gte: since } } : {}),
    ...(options.includeHidden ? {} : { isHidden: false }),
    ...(options.category ? { category: options.category } : {}),
    ...(options.tag ? { tags: { has: options.tag } } : {}),
    ...(options.sort === 'unreplied' ? { replies: { none: { isHidden: false } } } : {}),
    ...(options.sort === 'unanswered' ? { acceptedReplyId: null, category: options.category ?? 'QUESTION' } : {}),
    ...(options.q ? { OR: [{ title: { contains: options.q, mode: 'insensitive' } }, { body: { contains: options.q, mode: 'insensitive' } }] } : {}),
  };
  try {
    // Rank the complete matching seven-day feed in SQL before paginating.
    // Visible replies and net votes both contribute; hidden replies never do.
    let ranked: string[] | undefined;
    if (options.sort === 'trending') {
      const filters = [
        Prisma.sql`d."createdAt" >= ${since}`,
        ...(options.includeHidden ? [] : [Prisma.sql`NOT d."isHidden"`]),
        ...(options.category ? [Prisma.sql`d.category::text = ${options.category}`] : []),
        ...(options.tag ? [Prisma.sql`${options.tag} = ANY(d.tags)`] : []),
        ...(options.q ? [Prisma.sql`(d.title ILIKE ${'%' + options.q + '%'} OR d.body ILIKE ${'%' + options.q + '%'})`] : []),
      ];
      const rows = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT d.id FROM "Discussion" d WHERE ${Prisma.join(filters, ' AND ')}
        ORDER BY (COALESCE((SELECT SUM(v.value) FROM "DiscussionVote" v WHERE v."discussionId" = d.id), 0)
          + (SELECT COUNT(*) FROM "DiscussionReply" r WHERE r."discussionId" = d.id AND NOT r."isHidden")) DESC,
          d."createdAt" DESC, d.id
        LIMIT ${PAGE_SIZE} OFFSET ${(options.page - 1) * PAGE_SIZE}`);
      ranked = rows.map(row => row.id);
    }
    const [total, items] = await Promise.all([
      prisma.discussion.count({ where }),
      prisma.discussion.findMany({
        where: ranked ? { ...where, id: { in: ranked } } : where,
        orderBy: options.sort === 'new' ? { createdAt: 'desc' } : { lastActivityAt: 'desc' },
        skip: ranked ? 0 : (options.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          id: true, title: true, body: true, category: true, tags: true, isHidden: true, acceptedReplyId: true, createdAt: true, lastActivityAt: true,
          author: { select: authorSelect },
          _count: { select: { replies: { where: { isHidden: false } } } },
        },
      }),
    ]);
    if (ranked) items.sort((a, b) => ranked.indexOf(a.id) - ranked.indexOf(b.id));
    return { total, items: items.map(item => ({ ...item, author: publicAuthor(item.author) })), pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
  } catch {
    return null;
  }
}

export async function popularTags() {
  if (!isDatabaseConfigured()) return [];
  try {
    const rows = await prisma.$queryRaw<{ tag: string; uses: bigint }[]>`
      SELECT tag, COUNT(*) AS uses FROM (SELECT unnest(tags) AS tag FROM "Discussion" WHERE "isHidden" = false) t
      GROUP BY tag ORDER BY uses DESC LIMIT 12`;
    return rows.map(row => ({ tag: row.tag, uses: Number(row.uses) }));
  } catch {
    return [];
  }
}

/** A thread with replies. Hidden threads are returned only to moderators; 'unavailable' when the DB is down. */
export async function getDiscussion(id: string, viewer: { id: string; moderator: boolean } | null) {
  if (!isDatabaseConfigured()) return 'unavailable' as const;
  try {
    const discussion = await prisma.discussion.findUnique({
      where: { id },
      select: {
        id: true, title: true, body: true, category: true, tags: true, isHidden: true, hiddenReason: true, acceptedReplyId: true, createdAt: true, updatedAt: true,
        author: { select: authorSelect },
        replies: {
          orderBy: { createdAt: 'asc' },
          take: 300,
          select: { id: true, parentId: true, body: true, isHidden: true, hiddenReason: true, createdAt: true, updatedAt: true, author: { select: authorSelect } },
        },
      },
    });
    if (!discussion) return null;
    if (discussion.isHidden && !viewer?.moderator) return null;
    return { ...discussion, author: publicAuthor(discussion.author), replies: discussion.replies.map(reply => ({ ...reply, author: publicAuthor(reply.author) })) };
  } catch {
    return 'unavailable' as const;
  }
}

/** Public profile: name, join date and visible contributions only. Never email. */
export async function getPublicProfile(userId: string) {
  if (!isDatabaseConfigured()) return 'unavailable' as const;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, name: true, bio: true, role: true, admissionYear: true, createdAt: true, email: true,
        discussions: { where: { isHidden: false }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, title: true, category: true, createdAt: true, acceptedReplyId: true, _count: { select: { replies: { where: { isHidden: false } } } } } },
        _count: { select: { discussionReplies: { where: { isHidden: false } } } },
      },
    });
    if (!user) return null;
    const accepted = await prisma.discussion.count({ where: { isHidden: false, acceptedReply: { authorId: userId, isHidden: false } } });
    const { email, ...rest } = user;
    return { ...rest, college: isCollegeEmail(email, domains()), acceptedAnswers: accepted };
  } catch {
    return 'unavailable' as const;
  }
}
