import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import { indiaMonth, milestone, podium } from '@/lib/resources/ranks.mjs';

const approved = { status: 'APPROVED' as const, uploaderId: { not: null } };
const month = cache(() => indiaMonth());

const leaders = cache(async (monthly: boolean) => {
  const rows = await prisma.resource.groupBy({
    by: ['uploaderId'],
    where: monthly ? { ...approved, createdAt: month() } : approved,
    _count: { _all: true },
    orderBy: [{ _count: { uploaderId: 'desc' } }, { uploaderId: 'asc' }],
    take: 10,
  });
  return rows.map(row => ({ id: row.uploaderId!, count: row._count._all }));
});

export type ContributorTier = { total: number; badge: string };

/** One grouped query for a whole feed or thread, rather than one query per author. */
export async function contributorTiers(ids: (string | null | undefined)[]) {
  const users = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const tiers = new Map<string, ContributorTier>();
  if (!users.length) return tiers;
  const rows = await prisma.resource.groupBy({
    by: ['uploaderId'],
    where: { ...approved, uploaderId: { in: users } },
    _count: { _all: true },
  });
  for (const row of rows) {
    const badge = milestone(row._count._all);
    if (row.uploaderId && badge) tiers.set(row.uploaderId, { total: row._count._all, badge });
  }
  return tiers;
}

export async function achievements(id: string) {
  const where = { ...approved, uploaderId: id };
  const [total, recent, top] = await Promise.all([
    prisma.resource.count({ where }),
    prisma.resource.count({ where: { ...where, createdAt: month() } }),
    leaders(true),
  ]);
  return { total, recent, badge: milestone(total), rank: podium(recent, top.map(row => row.count)) };
}

export async function boards() {
  const [monthly, lifetime] = await Promise.all([leaders(true), leaders(false)]);
  const users = await prisma.user.findMany({
    where: { id: { in: [...monthly, ...lifetime].map(row => row.id) } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map(user => [user.id, user.name]));
  function entries(rows: typeof monthly) {
    return rows.map(row => ({
      ...row, name: names.get(row.id)?.trim() || 'JIIT student',
      rank: 1 + rows.filter(other => other.count > row.count).length,
    }));
  }
  return { monthly: entries(monthly), lifetime: entries(lifetime) };
}
