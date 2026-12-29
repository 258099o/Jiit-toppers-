import 'server-only';

import { getCacheDriver, metricsRedis } from '@/lib/server/cache';

/** The lists that `lib/server/queue.ts` writes. A test checks that the names still match. */
const WAITING = 'jt:jobs:pending';
const GIVEN_UP = 'jt:jobs:dlq';

type JobQueue = { scope: 'shared' | 'instance'; waiting: number; givenUp: number };

/** How many background jobs wait, and how many failed for good. Null when Redis is set up but cannot be read. */
export async function readJobQueue(): Promise<JobQueue | null> {
  if (getCacheDriver() !== 'redis') {
    const queue = globalThis.__jtMemQueue;
    return { scope: 'instance', waiting: queue?.depth() ?? 0, givenUp: queue?.deadLetters().length ?? 0 };
  }
  try {
    const [waiting, givenUp] = await metricsRedis([['LLEN', WAITING], ['LLEN', GIVEN_UP]]) as number[];
    return { scope: 'shared', waiting, givenUp };
  } catch {
    return null;
  }
}
