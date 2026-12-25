import { getOrCreateRequestId, logStructured } from '@/lib/observability/telemetry.mjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    logStructured({
      level: 'info',
      event: 'server.register',
      meta: {
        runtime: process.env.NEXT_RUNTIME,
        env: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
      },
    });
  }
}

export async function onRequestError(
  error: { digest?: string } & Error,
  request: { path: string; method: string; headers: Record<string, string | string[] | undefined> },
  context: { routerKind?: string; routePath?: string; routeType?: string },
) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { reportServerError } = await import('@/lib/observability/error-reporter');
  const rawHeader = request.headers['x-request-id'];
  const requestId = getOrCreateRequestId({
    get: (k: string) => {
      if (k !== 'x-request-id') return null;
      return Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
    },
  });
  await reportServerError({
    source: `next.${context.routeType || 'request'}`,
    error,
    requestId,
    path: context.routePath || request.path,
    method: request.method,
  });
}
