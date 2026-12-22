import 'server-only';

import { isDatabaseConfigured, prisma } from '@/lib/prisma';

export async function loadCampus() {
  if (!isDatabaseConfigured()) return null;
  try {
    const [announcements, events, clubs] = await Promise.all([
      prisma.announcement.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { publishedAt: 'desc' },
        take: 20,
        select: { id: true, title: true, content: true, sourceUrl: true, sourceCheckedAt: true, trust: true, publishedAt: true, campus: { select: { name: true } } },
      }),
      prisma.campusEvent.findMany({
        where: { status: 'PUBLISHED', OR: [{ startsAt: null }, { startsAt: { gte: new Date(Date.now() - 86_400_000) } }] },
        orderBy: { startsAt: { sort: 'asc', nulls: 'last' } },
        take: 30,
        select: { id: true, title: true, description: true, startsAt: true, endsAt: true, venue: true, sourceUrl: true, category: true, trust: true, campus: { select: { name: true } } },
      }),
      prisma.club.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        take: 100,
        select: { id: true, name: true, category: true, description: true, websiteUrl: true, instagramUrl: true, sourceUrl: true, trust: true },
      }),
    ]);
    return { announcements, events, clubs };
  } catch {
    return null;
  }
}
