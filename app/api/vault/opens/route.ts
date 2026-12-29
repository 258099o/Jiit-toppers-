import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonNoStore, parseBody, sameOrigin } from '@/lib/http/api';
import { limitAddress } from '@/lib/server/ip-throttle';
import { countSubjectOpen } from '@/lib/server/vault-popular';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,80}$/) }).strict();

/** Counts that a subject's files were opened. Stores the subject and the day, never who. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  // Roomy, because a whole hostel can share one address.
  const limited = await limitAddress('vault:opens', request, 1500, 3_600_000);
  if (limited) return limited;
  const parsed = await parseBody(request, schema, 200, 'INVALID_SUBJECT');
  if (!parsed.ok) return parsed.response;
  await countSubjectOpen(parsed.data.slug);
  return new NextResponse(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}
