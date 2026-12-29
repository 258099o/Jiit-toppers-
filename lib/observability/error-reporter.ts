import 'server-only';

import { logStructured, markRequestFailed, recordFailure } from './telemetry.mjs';

export interface ServerErrorReport {
  source: string;
  error: unknown;
  requestId?: string;
  path?: string;
  method?: string;
}

function errorMessage(error: unknown): { name: string; message: string; stack?: string; digest?: string } {
  if (error instanceof Error) {
    const withDigest = error as Error & { digest?: string };
    return {
      name: error.name || 'Error',
      message: error.message.slice(0, 400),
      stack: error.stack?.split('\n').slice(0, 6).join('\n'),
      ...(withDigest.digest ? { digest: withDigest.digest } : {}),
    };
  }
  return { name: 'UnknownError', message: String(error).slice(0, 400) };
}

declare global {
  var __jtReportedErrors: WeakSet<object> | undefined;
}
const reported = globalThis.__jtReportedErrors ??= new WeakSet<object>();

/**
 * Emits a structured error log and, when configured via `ERROR_TRACKING_WEBHOOK_URL`,
 * forwards non-PII diagnostic metadata without blocking or throwing.
 */
export async function reportServerError(report: ServerErrorReport): Promise<void> {
  // A route that reports its error and throws it again is heard a second time from `onRequestError`.
  if (typeof report.error === 'object' && report.error !== null) {
    if (reported.has(report.error)) return;
    reported.add(report.error);
  }
  recordFailure();
  markRequestFailed(report.requestId);
  const details = errorMessage(report.error);
  logStructured({
    level: 'error',
    event: `error.${report.source}`,
    requestId: report.requestId,
    route: report.path,
    status: 500,
    meta: {
      method: report.method,
      errorName: details.name,
      message: details.message,
      digest: details.digest,
    },
  });

  const webhookUrl = process.env.ERROR_TRACKING_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'jiit-toppers',
        env: process.env.VERCEL_ENV || process.env.NODE_ENV || 'development',
        ts: new Date().toISOString(),
        source: report.source,
        requestId: report.requestId,
        path: report.path,
        method: report.method,
        error: { name: details.name, message: details.message, digest: details.digest },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    // Error reporter must never crash the request lifecycle.
  }
}
