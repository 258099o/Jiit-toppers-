import { type NextRequest } from 'next/server';
import { constantTimeEqual } from '@/lib/auth/crypto-hardening.mjs';
import { guard, jsonNoStore, trackApiTiming, withTimeout } from '@/lib/http/api';
import { cacheDelete, cacheSetJson } from '@/lib/server/cache';
import { processQueueBatch, type JobHandler } from '@/lib/server/queue';
import { readJobQueue } from '@/lib/observability/job-queue';
import { logStructured } from '@/lib/observability/telemetry.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const jobHandlers: Record<string, JobHandler> = {
  'cache.invalidate': async payload => {
    const key = typeof payload.key === 'string' && payload.key.trim() ? payload.key.trim() : 'search:default';
    await cacheDelete(key);
  },
  'resource.reindex': async payload => {
    logStructured({ level: 'info', event: 'job.resource_reindex', meta: { scope: String(payload.scope ?? 'all') } });
  },
  'cache.warm': async payload => {
    const key = typeof payload.key === 'string' && payload.key.trim() ? payload.key.trim() : 'ops:warm';
    await cacheSetJson(key, { warmedAt: new Date().toISOString() }, 300);
  },
  'ops.heartbeat': async () => {
    logStructured({ level: 'info', event: 'job.ops_heartbeat' });
  },
};

export async function POST(request: NextRequest) {
  return trackApiTiming('/api/jobs/process', request, async () => {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const providedSecret = request.headers.get('x-cron-secret')?.trim() ?? '';
    const authorizedByCron = Boolean(cronSecret && providedSecret && constantTimeEqual(cronSecret, providedSecret));

    if (!authorizedByCron) {
      const checked = await guard(request, { mutate: true, role: 'ADMIN' });
      if (!checked.ok) return checked.response;
    }

    const summary = await withTimeout(processQueueBatch(jobHandlers, 20), 8000, 'queue.process');
    const queue = await readJobQueue();
    // The queue cannot count these itself when it lives in Redis. Null: they could not be counted.
    const deadLetterCount = queue?.givenUp ?? null;
    if (summary.failed > 0 || deadLetterCount !== 0) {
      logStructured({ level: 'warn', event: 'jobs.need_attention', meta: { failed: summary.failed, remaining: summary.remaining, givenUp: deadLetterCount } });
    }
    return jsonNoStore({ ok: true, ...summary, deadLetterCount }, 200);
  });
}
