import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { prisma } from '@/lib/prisma';
import { allow } from '@/lib/server/ip-throttle';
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
  if (!allow('sync-get', request, 60, 60_000)) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request);
  if (!auth.ok) return auth.response;
  try {
    const rows = await prisma.userSyncItem.findMany({ where: { userId: auth.user.id }, select: { key: true, value: true, updatedAt: true } });
    return jsonNoStore({ items: rows.map(row => ({ key: row.key, value: row.value === '\u0000' ? null : row.value, updatedAt: row.updatedAt.getTime() })) });
  } catch {
    return databaseUnavailable();
  }
}

/**
 * Saves changed items, last write wins: an item older than what the account
 * already holds is ignored, so a stale device cannot overwrite newer work.
 */
export async function PUT(request: NextRequest) {
  if (!allow('sync-put', request, 60, 60_000)) return jsonNoStore({ error: 'RATE_LIMITED' }, 429);
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseBody(request, putSchema, SYNC_MAX_VALUE * 3 + 10_000, 'INVALID_SYNC');
  if (!parsed.ok) return parsed.response;
  const userId = auth.user.id;
  const now = Date.now();
  try {
    const saved: string[] = [];
    for (const item of parsed.data.items) {
      // A clock far in the future would pin an item forever; clamp it.
      const at = new Date(Math.min(item.updatedAt, now + 60_000));
      // A removal is kept as a marker so other devices remove it too.
      const value = item.value ?? '\u0000';
      const result = await prisma.userSyncItem.updateMany({ where: { userId, key: item.key, updatedAt: { lt: at } }, data: { value, updatedAt: at } });
      if (result.count === 0) {
        const exists = await prisma.userSyncItem.findUnique({ where: { userId_key: { userId, key: item.key } }, select: { userId: true } });
        if (exists) continue;
        await prisma.userSyncItem.create({ data: { userId, key: item.key, value, updatedAt: at } }).catch(() => undefined);
      }
      saved.push(item.key);
    }
    return jsonNoStore({ saved });
  } catch {
    return databaseUnavailable();
  }
}
