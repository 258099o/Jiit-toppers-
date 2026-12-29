import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { databaseUnavailable, guard, jsonNoStore, parseBody } from '@/lib/http/api';
import { withIdempotency } from '@/lib/http/idempotency';
import { asStudent, studentDb } from '@/lib/db/as-student';
import { REMOVED, saveSyncItems } from '@/lib/db/sync-items.mjs';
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
  const auth = await guard(request, { rateLimit: { scope: 'sync-get', max: 60, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  try {
    const rows = await studentDb(auth.user.id).userSyncItem.findMany({ where: { userId: auth.user.id, key: { in: SYNC_KEYS } }, select: { key: true, value: true, updatedAt: true } });
    return jsonNoStore({ items: rows.map(row => ({ key: row.key, value: row.value === REMOVED ? null : row.value, updatedAt: row.updatedAt.getTime() })) });
  } catch {
    return databaseUnavailable();
  }
}

/** Saves changed items; the newest edit of each wins. */
export async function PUT(request: NextRequest) {
  const auth = await guard(request, { mutate: true, rateLimit: { scope: 'sync-put', max: 60, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;

  return withIdempotency(request, auth.user.id, async () => {
    const parsed = await parseBody(request, putSchema, SYNC_MAX_VALUE * 3 + 10_000, 'INVALID_SYNC');
    if (!parsed.ok) return parsed.response;
    const userId = auth.user.id;
    // A device whose clock runs ahead cannot block later edits for longer than a minute.
    const latest = Date.now() + 60_000;
    const items = parsed.data.items.map(item => ({ ...item, updatedAt: Math.min(item.updatedAt, latest) }));
    try {
      await asStudent(userId, tx => saveSyncItems(tx, userId, items));
      return jsonNoStore({ saved: items.map(item => item.key) });
    } catch {
      return databaseUnavailable();
    }
  });
}
