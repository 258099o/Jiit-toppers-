import 'server-only';

import { isDatabaseConfigured, prisma } from '@/lib/prisma';
import type { MessMenuBody } from '@/lib/mess/mess.mjs';

export type PublishedMessMenu = {
  id: string;
  mess: string;
  weekStart: string;
  menu: MessMenuBody;
  notes: string | null;
  sourceLabel: string | null;
  sourceUrl: string | null;
  trust: 'OFFICIAL' | 'VERIFIED' | 'COMMUNITY' | 'DEMO';
  updatedAt: string;
};

function isBody(value: unknown): value is MessMenuBody {
  return typeof value === 'object' && value !== null && Array.isArray((value as MessMenuBody).days);
}

/**
 * The latest published menu of each mess, up to and including `weekStart`.
 * A mess that has not published this week keeps showing its last menu,
 * labelled with the week it was published for. null when the database is unavailable.
 */
export async function loadMessMenus(weekStart: string): Promise<PublishedMessMenu[] | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const rows = await prisma.messMenu.findMany({
      where: { status: 'PUBLISHED', weekStart: { lte: new Date(`${weekStart}T00:00:00Z`) } },
      orderBy: [{ weekStart: 'desc' }, { mess: 'asc' }],
      distinct: ['mess'],
      take: 20,
      select: { id: true, mess: true, weekStart: true, menu: true, notes: true, sourceLabel: true, sourceUrl: true, trust: true, updatedAt: true },
    });
    return rows
      .filter(row => isBody(row.menu))
      .map(row => ({
        ...row,
        menu: row.menu as unknown as MessMenuBody,
        weekStart: row.weekStart.toISOString().slice(0, 10),
        updatedAt: row.updatedAt.toISOString(),
      }))
      .sort((a, b) => a.mess.localeCompare(b.mess));
  } catch {
    return null;
  }
}
