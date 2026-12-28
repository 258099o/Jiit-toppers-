import { NextResponse, type NextRequest } from 'next/server';
import type { Prisma } from '@prisma/client';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { messMenuSchema, weekStartOf } from '@/lib/mess/mess.mjs';
import { isDatabaseConfigured, prisma } from '@/lib/prisma';
import { allowAsync } from '@/lib/server/ip-throttle';
import { loadMessMenus } from '@/lib/server/mess';
import { audit } from '@/lib/server/notify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Public: the latest published menu of each mess for a week (default: this week, India time). */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('mess:get', request, 120, 60_000))) {
    return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  }
  const week = request.nextUrl.searchParams.get('week');
  const weekStart = week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : weekStartOf();
  const menus = await loadMessMenus(weekStart);
  if (menus === null) return databaseUnavailable();
  return NextResponse.json({ weekStart, menus }, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' } });
}

/** Moderators and admins publish or replace one mess's menu for one week. */
export async function POST(request: NextRequest) {
  const auth = await guard(request, { mutate: true, role: 'MODERATOR' });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, messMenuSchema, 24_000, 'INVALID_MENU');
  if (!parsed.ok) return parsed.response;
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const { mess, weekStart, days, times, notes, sourceLabel, sourceUrl, status } = parsed.data;
  const menu = { days: [...days].sort((a, b) => a.day - b.day), ...(times ? { times } : {}) } as unknown as Prisma.InputJsonValue;
  const fields = { menu, notes, sourceLabel, sourceUrl, status, trust: sourceUrl ? 'VERIFIED' as const : 'COMMUNITY' as const };
  const week = new Date(`${weekStart}T00:00:00Z`);

  try {
    const saved = await prisma.messMenu.upsert({
      where: { mess_weekStart: { mess, weekStart: week } },
      create: { mess, weekStart: week, createdById: auth.user.id, ...fields },
      update: fields,
      select: { id: true, mess: true, weekStart: true, status: true, createdAt: true, updatedAt: true },
    });
    const created = saved.createdAt.getTime() === saved.updatedAt.getTime();
    await audit(auth.user.id, created ? 'MESS_MENU_CREATED' : 'MESS_MENU_UPDATED', 'messMenu', saved.id, { mess, weekStart, status });
    return jsonNoStore({ item: { ...saved, weekStart } }, created ? 201 : 200);
  } catch {
    return databaseUnavailable();
  }
}
