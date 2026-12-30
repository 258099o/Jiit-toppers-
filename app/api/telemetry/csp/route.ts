import type { NextRequest } from 'next/server';
import { summariseReport } from '@/lib/http/csp.mjs';
import { readJsonBounded } from '@/lib/http/read-json-bounded.mjs';
import { getOrCreateRequestId, logStructured } from '@/lib/observability/telemetry.mjs';
import { limitAddress } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Browsers post here when the Content-Security-Policy blocks something. Anyone can, so it only writes a short log line. */
export async function POST(request: NextRequest) {
  const limited = await limitAddress('telemetry:csp', request, 30, 60_000);
  if (limited) return limited;
  const body = await readJsonBounded(request, 8_000);
  const report = body.ok ? summariseReport(body.value) : null;
  if (report) logStructured({ level: 'warn', event: 'csp.blocked', requestId: getOrCreateRequestId(request.headers), route: report.page, meta: report });
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
