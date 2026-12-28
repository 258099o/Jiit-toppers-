import crypto from 'node:crypto';

const MAX_IN_MEMORY_JOBS = 500;
const MAX_SEEN_KEYS = 2000;

/**
 * Pure, bounded in-memory background job queue core with idempotency deduplication
 * and retry/dead-letter tracking. Used directly in tests and as a single-node
 * fallback when Upstash Redis is not configured.
 */
export function createMemoryQueue() {
  const queue = [];
  const deadLetter = [];
  const seenKeys = new Map();

  function pruneSeen(nowMs) {
    for (const [k, expiresAt] of seenKeys.entries()) {
      if (expiresAt <= nowMs) seenKeys.delete(k);
    }
    while (seenKeys.size > MAX_SEEN_KEYS) {
      const oldest = seenKeys.keys().next().value;
      if (!oldest) break;
      seenKeys.delete(oldest);
    }
  }

  return {
    enqueue({ type, payload, idempotencyKey, maxAttempts = 3 }, nowMs = Date.now()) {
      if (typeof type !== 'string' || !type.trim()) {
        throw new Error('Job type is required');
      }
      if (idempotencyKey) {
        pruneSeen(nowMs);
        if (seenKeys.has(idempotencyKey)) {
          return { queued: false, duplicate: true, id: seenKeys.get(idempotencyKey) };
        }
      }
      if (queue.length >= MAX_IN_MEMORY_JOBS) {
        return { queued: false, duplicate: false, reason: 'QUEUE_FULL' };
      }

      const job = {
        id: crypto.randomUUID(),
        type: type.trim(),
        payload: payload ?? {},
        attempts: 0,
        maxAttempts,
        enqueuedAt: new Date(nowMs).toISOString(),
      };
      queue.push(job);
      if (idempotencyKey) {
        seenKeys.set(idempotencyKey, nowMs + 24 * 60 * 60 * 1000);
      }
      return { queued: true, duplicate: false, id: job.id, job };
    },

    async processBatch(handlers, batchSize = 10) {
      let processed = 0;
      let failed = 0;
      const count = Math.min(batchSize, queue.length);

      for (let i = 0; i < count; i += 1) {
        const job = queue.shift();
        if (!job) break;
        const handler = handlers[job.type];
        if (typeof handler !== 'function') {
          failed += 1;
          deadLetter.push({ ...job, error: `NO_HANDLER:${job.type}` });
          continue;
        }
        try {
          job.attempts += 1;
          await handler(job.payload, job);
          processed += 1;
        } catch (err) {
          if (job.attempts < job.maxAttempts) {
            queue.push(job);
          } else {
            failed += 1;
            deadLetter.push({ ...job, error: err instanceof Error ? err.message : 'JOB_FAILED' });
          }
        }
      }

      return { processed, failed, remaining: queue.length, deadLetterCount: deadLetter.length };
    },

    depth() {
      return queue.length;
    },

    deadLetters() {
      return deadLetter.slice();
    },
  };
}
