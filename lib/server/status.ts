import 'server-only';
import { activeAuthProvider } from '@/lib/auth/identity';
import { classroomConfig } from '@/lib/server/classroom';
import { cacheGetJson, cacheSetJson } from '@/lib/server/cache';
import { loadCampusWeather } from '@/lib/server/weather';
import { PORTAL_API } from '@/lib/portal/protocol.mjs';

export type ServiceState = 'up' | 'down' | 'off';
export type ServiceCheck = { key: string; name: string; state: ServiceState; detail: string };

const STATUS_CACHE_KEY = 'status:checks:v1';

async function within<T>(ms: number, work: () => Promise<T>): Promise<T | 'timeout'> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work(),
      new Promise<'timeout'>(resolve => {
        timer = setTimeout(() => resolve('timeout'), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Live checks of what the site depends on. Results are cached across instances
 * for 60s so /status cannot be used to hammer Postgres or the JIIT portal.
 */
export async function serviceChecks(): Promise<{ at: number; checks: ServiceCheck[] }> {
  const cached = await cacheGetJson<{ at: number; checks: ServiceCheck[] }>(STATUS_CACHE_KEY);
  if (cached) return cached;

  const database = async (): Promise<ServiceCheck> => {
    const name = 'Accounts and saved data';
    if (!process.env.DATABASE_URL) return { key: 'database', name, state: 'off', detail: 'Not set up on this deployment.' };
    try {
      const { prisma } = await import('@/lib/prisma');
      const result = await within(4000, () => prisma.$queryRaw`SELECT 1`);
      return result === 'timeout'
        ? { key: 'database', name, state: 'down', detail: 'The database did not answer in time.' }
        : { key: 'database', name, state: 'up', detail: 'Database reachable.' };
    } catch {
      return { key: 'database', name, state: 'down', detail: 'The database could not be reached.' };
    }
  };

  const portal = async (): Promise<ServiceCheck> => {
    const name = 'JIIT portal (My JIIT)';
    try {
      const res = await fetch(new URL(PORTAL_API).origin, {
        method: 'HEAD',
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      return res ? { key: 'portal', name, state: 'up', detail: 'The JIIT portal is answering.' } : { key: 'portal', name, state: 'down', detail: 'No response.' };
    } catch {
      return { key: 'portal', name, state: 'down', detail: 'The JIIT portal could not be reached from our server.' };
    }
  };

  const weather = async (): Promise<ServiceCheck> => {
    const result = await within(6000, loadCampusWeather);
    return result && result !== 'timeout'
      ? { key: 'weather', name: 'Campus weather', state: 'up', detail: 'Live weather for JIIT Noida.' }
      : { key: 'weather', name: 'Campus weather', state: 'down', detail: 'The weather service is not answering; the world shows a clear sky.' };
  };

  const ai = (): ServiceCheck => {
    const on = Boolean(
      (process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN) ||
        (process.env.AI_GATEWAY_API_KEY && process.env.AI_ASSISTANT_MODEL),
    );
    return {
      key: 'ai',
      name: 'Topper on the server',
      state: on ? 'up' : 'off',
      detail: on ? 'Server AI is switched on.' : 'Not switched on. Topper answers from JIIT facts, or with the free AI on your device.',
    };
  };

  const checks = await Promise.all([database(), portal(), weather()]);
  const auth: ServiceCheck = activeAuthProvider()
    ? { key: 'auth', name: 'Google sign-in', state: 'up', detail: 'Sign-in is set up.' }
    : { key: 'auth', name: 'Google sign-in', state: 'off', detail: 'Not set up on this deployment.' };
  const classroom: ServiceCheck = classroomConfig()
    ? { key: 'classroom', name: 'Google Classroom', state: 'up', detail: 'Classroom connection is set up.' }
    : { key: 'classroom', name: 'Google Classroom', state: 'off', detail: 'Not set up on this deployment.' };

  const payload = { at: Date.now(), checks: [checks[0], auth, checks[1], classroom, ai(), checks[2]] };
  await cacheSetJson(STATUS_CACHE_KEY, payload, 60);
  return payload;
}
