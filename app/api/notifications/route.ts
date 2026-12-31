import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { studentDb } from '@/lib/db/as-student';
import { notificationsPatchSchema } from '@/lib/validation/platform.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  const userId = auth.user.id;

  try {
    const unread = await studentDb(auth.user.id).notification.count({ where: { userId, readAt: null } });
    if (request.nextUrl.searchParams.get('countOnly') === '1') return jsonNoStore({ unread });

    const notifications = await studentDb(auth.user.id).notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, type: true, title: true, body: true, href: true, readAt: true, createdAt: true },
    });
    return jsonNoStore({ unread, notifications });
  } catch {
    return databaseUnavailable();
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, notificationsPatchSchema, 8_000);
  if (!parsed.ok) return parsed.response;

  try {
    // Scoped by userId: ids belonging to other students are silently ignored.
    const where = 'all' in parsed.data
      ? { userId: auth.user.id, readAt: null }
      : { userId: auth.user.id, id: { in: parsed.data.ids }, readAt: null };
    const result = await studentDb(auth.user.id).notification.updateMany({ where, data: { readAt: new Date() } });
    return jsonNoStore({ updated: result.count });
  } catch {
    return databaseUnavailable();
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  try {
    const result = await studentDb(auth.user.id).notification.deleteMany({ where: { userId: auth.user.id, readAt: { not: null } } });
    return jsonNoStore({ deleted: result.count });
  } catch {
    return databaseUnavailable();
  }
}
