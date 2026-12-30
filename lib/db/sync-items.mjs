/**
 * Stored in place of a value the student removed, so their other devices remove it too.
 * Postgres text cannot hold a NUL character; this one it can, and no tool saves it.
 */
export const REMOVED = '\u0001';

/** Postgres refuses NUL and half of a split emoji; one bad character must not block the whole save. */
const storable = value => value.replaceAll('\u0000', '').toWellFormed();

/**
 * Saves changed items in one statement. The newest edit wins, also when two devices
 * save at the same moment. `tx` must already be acting as this student.
 * @param {{ $executeRaw: Function }} tx
 * @param {string} userId
 * @param {{ key: string, value: string | null, updatedAt: number }[]} items
 */
export async function saveSyncItems(tx, userId, items) {
  const newest = new Map();
  for (const item of items) if (!(newest.get(item.key)?.updatedAt >= item.updatedAt)) newest.set(item.key, item);
  if (!newest.size) return;
  const rows = JSON.stringify([...newest.values()].map(({ key, value, updatedAt }) => ({ key, value: value === null ? REMOVED : storable(value), at: new Date(updatedAt).toISOString() })));
  // The column holds UTC without a zone.
  await tx.$executeRaw`
    INSERT INTO "UserSyncItem" ("userId", "key", "value", "updatedAt")
    SELECT ${userId}, item."key", item."value", item."at" AT TIME ZONE 'UTC'
    FROM jsonb_to_recordset(${rows}::jsonb) AS item("key" text, "value" text, "at" timestamptz)
    ON CONFLICT ("userId", "key") DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = EXCLUDED."updatedAt"
    WHERE "UserSyncItem"."updatedAt" < EXCLUDED."updatedAt"`;
}
