/**
 * The decisions behind account sync, kept free of the browser so they can be
 * tested. `known` is what the account and this device last agreed on; `dirty`
 * is when a local change nobody has saved yet was first noticed.
 */

/** Room for the JSON wrapper under the server's request limit. */
export const SYNC_BATCH_BYTES = 480_000;

const bytes = text => new TextEncoder().encode(text).length;

/** Notes when each unsaved local change was made. Returns true if anything is waiting to be saved. */
export function noteChanges(meta, keys, read, now) {
  let waiting = false;
  for (const key of keys) {
    const raw = read(key);
    const known = meta.known[key];
    if (known ? known.raw === raw : raw === null) { delete meta.dirty[key]; continue; }
    waiting = true;
    // Data that was here before the student ever synced has no edit time.
    if (!known && !meta.lastSync) continue;
    if (meta.dirty[key]?.raw !== raw) meta.dirty[key] = { raw, at: now };
  }
  return waiting;
}

/** When the copy on this device was last changed; 0 when it predates the first sync. */
export function localTime(meta, key, raw) {
  const known = meta.known[key];
  if (known && known.raw === raw) return known.at;
  return meta.dirty[key]?.at ?? 0;
}

/** 'take' the account's copy, 'agree' that both match, or 'keep' this device's newer copy. */
export function decide(meta, key, raw, server) {
  if (server.value === raw) return 'agree';
  return server.updatedAt > localTime(meta, key, raw) ? 'take' : 'keep';
}

/**
 * Unsaved changes, split into requests the server will accept. An item too
 * large for the account is left out so it cannot block everything else.
 */
export function planPush(meta, keys, read, now, maxValue) {
  const batches = [];
  const tooLarge = [];
  let batch = [];
  let size = 0;
  for (const key of keys) {
    const raw = read(key);
    const known = meta.known[key];
    if (known ? known.raw === raw : raw === null) continue;
    if (raw !== null && raw.length > maxValue) { tooLarge.push(key); continue; }
    const item = { key, value: raw, updatedAt: meta.dirty[key]?.at ?? now };
    const weight = bytes(JSON.stringify(item));
    if (batch.length && size + weight > SYNC_BATCH_BYTES) { batches.push(batch); batch = []; size = 0; }
    batch.push(item);
    size += weight;
  }
  if (batch.length) batches.push(batch);
  return { batches, tooLarge };
}

/** Records a saved batch. A change made while it was being sent stays waiting. */
export function markSaved(meta, batch) {
  for (const item of batch) {
    meta.known[item.key] = { raw: item.value, at: item.updatedAt };
    if (meta.dirty[item.key]?.raw === item.value) delete meta.dirty[item.key];
  }
}
