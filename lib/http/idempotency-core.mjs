/**
 * Runs a submission once per key. `store` keeps the claim and the answer:
 *   claim(key, {token, requestHash}, ttl) -> true when this caller now owns the key
 *   read(key) -> {requestHash, status, body} | null (status null while running)
 *   finish(key, token, {requestHash, status, body}, ttl) -> true when still owned
 *   release(key, token)
 * Answers are plain {status, body, replay?} so this can be tested on its own.
 */
export const LOCK_TTL_SECONDS = 300;
export const REPLAY_TTL_SECONDS = 600;

const refuse = (status, error) => ({ status, body: { error } });

function answerFrom(record, requestHash) {
  if (!record) return refuse(409, 'IDEMPOTENCY_IN_PROGRESS');
  if (record.requestHash !== requestHash) return refuse(409, 'IDEMPOTENCY_KEY_REUSED');
  if (record.status === null) return refuse(409, 'IDEMPOTENCY_IN_PROGRESS');
  return { status: record.status, body: record.body, replay: true };
}

export async function runOnce({ store, key, token, requestHash, run }) {
  try {
    if (!(await store.claim(key, { token, requestHash }, LOCK_TTL_SECONDS))) return answerFrom(await store.read(key), requestHash);
  } catch {
    return refuse(503, 'IDEMPOTENCY_STORE_UNAVAILABLE');
  }

  let result;
  try {
    result = await run();
  } catch (error) {
    await store.release(key, token).catch(() => undefined);
    throw error;
  }

  // A failed or rejected attempt changed nothing, so the student may fix it and send it again.
  const saved = result.status >= 200 && result.status < 300;
  try {
    if (saved) await store.finish(key, token, { requestHash, status: result.status, body: result.body }, REPLAY_TTL_SECONDS);
    else await store.release(key, token);
  } catch {
    // The submission itself is done. The unfinished claim blocks a repeat until it runs out.
  }
  return result;
}
