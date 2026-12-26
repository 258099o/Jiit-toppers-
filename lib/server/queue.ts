import 'server-only';

import crypto from 'node:crypto';
import { getCircuitBreaker } from '@/lib/http/circuit-breaker.mjs';
import { createCircuitProtectedFetch } from '@/lib/server/circuit-protected-fetch.mjs';
import { createMemoryQueue } from '@/lib/server/queue-core.mjs';
import { logStructured } from '@/lib/observability/telemetry.mjs';

export interface BackgroundJob {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  enqueuedAt: string;
}

export type JobHandler = (payload: Record<string, unknown>, job: BackgroundJob) => Promise<void> | void;

const QUEUE_KEY = 'jt:jobs:pending';
const DLQ_KEY = 'jt:jobs:dlq';
const redisCircuit = getCircuitBreaker('upstash-redis-queue', { failureThreshold: 5, cooldownMs: 10_000 });
const redisFetch = createCircuitProtectedFetch(redisCircuit);

const memQueue = globalThis.__jtMemQueue ?? createMemoryQueue();
declare global {
  var __jtMemQueue: ReturnType<typeof createMemoryQueue> | undefined;
}
if (!globalThis.__jtMemQueue) globalThis.__jtMemQueue = memQueue;

function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

async function redisCommand<T = unknown>(command: (string | number)[]): Promise<T | null> {
  const cfg = redisConfig();
  if (!cfg) return null;
  try {
    const res = await redisFetch(cfg.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    const body = (await res.json()) as { result?: T; error?: string };
    return body?.error ? null : (body?.result ?? null);
  } catch {
    return null;
  }
}

export async function enqueueJob(input: {
  type: string;
  payload?: Record<string, unknown>;
  idempotencyKey?: string;
  maxAttempts?: number;
}) {
  const cfg = redisConfig();
  if (!cfg) {
    return memQueue.enqueue({
      type: input.type,
      payload: input.payload ?? {},
      idempotencyKey: input.idempotencyKey ?? '',
      maxAttempts: input.maxAttempts,
    });
  }

  if (input.idempotencyKey) {
    const dedupeKey = `jt:jobs:dedupe:${input.idempotencyKey}`;
    const claimed = await redisCommand<string>(['SET', dedupeKey, '1', 'EX', 86400, 'NX']);
    if (claimed === null) {
      // Either already claimed or Redis unavailable; check if key exists
      const exists = await redisCommand<number>(['EXISTS', dedupeKey]);
      if (exists === 1) return { queued: false, duplicate: true, id: input.idempotencyKey };
    }
  }

  const job: BackgroundJob = {
    id: crypto.randomUUID(),
    type: input.type.trim(),
    payload: input.payload ?? {},
    attempts: 0,
    maxAttempts: input.maxAttempts ?? 3,
    enqueuedAt: new Date().toISOString(),
  };
  const pushed = await redisCommand<number>(['LPUSH', QUEUE_KEY, JSON.stringify(job)]);
  if (pushed === null) {
    return memQueue.enqueue({
      type: input.type,
      payload: input.payload ?? {},
      idempotencyKey: input.idempotencyKey ?? '',
      maxAttempts: input.maxAttempts,
    });
  }
  return { queued: true, duplicate: false, id: job.id };
}

export async function processQueueBatch(handlers: Record<string, JobHandler>, batchSize = 10) {
  const cfg = redisConfig();
  if (!cfg) {
    return memQueue.processBatch(handlers, batchSize);
  }

  let processed = 0;
  let failed = 0;
  for (let i = 0; i < batchSize; i += 1) {
    const raw = await redisCommand<string>(['RPOP', QUEUE_KEY]);
    if (!raw) break;
    let job: BackgroundJob;
    try {
      job = JSON.parse(raw) as BackgroundJob;
    } catch {
      failed += 1;
      continue;
    }
    const handler = handlers[job.type];
    if (typeof handler !== 'function') {
      failed += 1;
      await redisCommand(['LPUSH', DLQ_KEY, JSON.stringify({ ...job, error: `NO_HANDLER:${job.type}` })]);
      continue;
    }
    try {
      job.attempts += 1;
      await handler(job.payload, job);
      processed += 1;
    } catch (err) {
      if (job.attempts < job.maxAttempts) {
        await redisCommand(['LPUSH', QUEUE_KEY, JSON.stringify(job)]);
      } else {
        failed += 1;
        await redisCommand([
          'LPUSH',
          DLQ_KEY,
          JSON.stringify({ ...job, error: err instanceof Error ? err.message : 'JOB_FAILED' }),
        ]);
      }
      logStructured({
        level: 'warn',
        event: 'queue.job_error',
        meta: { jobId: job.id, type: job.type, attempts: job.attempts },
      });
    }
  }

  const remaining = (await redisCommand<number>(['LLEN', QUEUE_KEY])) ?? 0;
  return { processed, failed, remaining, deadLetterCount: 0 };
}
