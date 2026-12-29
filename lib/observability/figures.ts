import 'server-only';

import { getCacheDriver, metricsRedis } from '@/lib/server/cache';
import { createSender, percentOf, recentHourKeys, summariseHours } from './shared-metrics.mjs';
import { getLatencyStats, getRuntimeStats, sharedPending } from './telemetry.mjs';

const sendIfDue = createSender({ pending: sharedPending, send: command => metricsRedis([command]) });

/** Adds this server's counts to the shared ones. Call it only after the answer has been sent. Never throws. */
export async function shareFigures() {
  if (getCacheDriver() === 'redis') await sendIfDue();
}

type Figures = ReturnType<typeof summariseHours> & {
  /** `shared`: every server, last 24 hours. `instance`: only the server answering, since `since`. */
  scope: 'shared' | 'instance';
  why: 'shared' | 'redis_not_configured' | 'redis_unavailable';
  since: number;
};

function ownFigures(why: 'redis_not_configured' | 'redis_unavailable'): Figures {
  const { totalCount, totalErrors, p50Ms, p95Ms, p99Ms, routes } = getLatencyStats();
  const { since, failures, cache, database } = getRuntimeStats();
  return {
    scope: 'instance', why, since,
    answers: { count: totalCount, errors: totalErrors, errorPercent: percentOf(totalErrors, totalCount), p50Ms, p95Ms, p99Ms },
    routes: Object.entries(routes).map(([route, stats]) => ({ route, ...stats })),
    failures, cache, database,
  };
}

/** Speed, errors and cache use: for every server when Redis can be read, otherwise for this one, and it says which. */
export async function readFigures(): Promise<Figures> {
  if (getCacheDriver() !== 'redis') return ownFigures('redis_not_configured');
  const now = Date.now();
  try {
    await sendIfDue(true); // so an admin sees what this server counted a moment ago
    const hours = await metricsRedis(recentHourKeys(now).map(key => ['HGETALL', key])) as (string | number)[][];
    return { scope: 'shared', why: 'shared', since: now - 24 * 3_600_000, ...summariseHours(hours) };
  } catch {
    return ownFigures('redis_unavailable');
  }
}
