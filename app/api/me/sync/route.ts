import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { withIdempotency } from '@/lib/http/idempotency';
import { prisma } from '@/lib/prisma';
import { allowAsync } from '@/lib/server/ip-throttle';
import { SYNC_KEYS, SYNC_MAX_VALUE } from '@/lib/sync/keys.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const putSchema = z
  .object({
    items: z
      .array(
        z.object({
          key: z.enum(SYNC_KEYS as [string, ...string[]]),
          /** null: removed on the device. */
          value: z.string().max(SYNC_MAX_VALUE).nullable(),
          updatedAt: z.number().int().positive(),
        }).strict(),
      )
      .max(SYNC_KEYS.length),
  })
  .strict();

/** The caller's own synced tool data. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('sync-get', request, 60, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { rateLimit: false });
  if (!auth.ok) return auth.response;
  try {
    const rows = await prisma.userSyncItem.findMany({ where: { userId: auth.user.id, key: { in: SYNC_KEYS } }, select: { key: true, value: true, updatedAt: true } });
    return jsonNoStore({ items: rows.map(row => ({ key: row.key, value: row.value === '\u0000' ? null : row.value, updatedAt: row.updatedAt.getTime() })) });
  } catch {
    return databaseUnavailable();
  }
}

/**
 * Saves changed items, last write wins, using batched reads/writes instead of N+1 loops.
 */
export async function PUT(request: NextRequest) {
  if (!(await allowAsync('sync-put', request, 60, 60_000))) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true, rateLimit: false });
  if (!auth.ok) return auth.response;

  return withIdempotency(request, auth.user.id, async () => {
    const parsed = await parseBody(request, putSchema, SYNC_MAX_VALUE * 3 + 10_000, 'INVALID_SYNC');
    if (!parsed.ok) return parsed.response;
    const userId = auth.user.id;
    const now = Date.now();
    try {
      const keys = parsed.data.items.map(item => item.key);
      const existingRows = await prisma.userSyncItem.findMany({
        where: { userId, key: { in: keys } },
        select: { key: true, updatedAt: true },
      });
      const existingByKey = new Map(existingRows.map(r => [r.key, r.updatedAt.getTime()]));

      const toCreate: Array<{ userId: string; key: string; value: string; updatedAt: Date }> = [];
      const toUpdate: Array<{ key: string; value: string; updatedAt: Date }> = [];

      for (const item of parsed.data.items) {
        const atMs = Math.min(item.updatedAt, now + 60_000);
        const at = new Date(atMs);
        const value = item.value ?? '\u0000';
        const existingAt = existingByKey.get(item.key);
        if (existingAt === undefined) {
          toCreate.push({ userId, key: item.key, value, updatedAt: at });
        } else if (atMs > existingAt) {
          toUpdate.push({ key: item.key, value, updatedAt: at });
        }
      }

      if (toCreate.length > 0) {
        await prisma.userSyncItem.createMany({ data: toCreate, skipDuplicates: true });
      }
      if (toUpdate.length > 0) {
        await prisma.$transaction(
          toUpdate.map(entry =>
            prisma.userSyncItem.updateMany({
              where: { userId, key: entry.key, updatedAt: { lt: entry.updatedAt } },
              data: { value: entry.value, updatedAt: entry.updatedAt },
            }),
          ),
        );
      }

      return jsonNoStore({ saved: [...toCreate.map(c => c.key), ...toUpdate.map(u => u.key)] });
    } catch {
      return databaseUnavailable();
    }
  });
}
