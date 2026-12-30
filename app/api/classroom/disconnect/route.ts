import { type NextRequest } from 'next/server';
import { jsonNoStore, sameOrigin } from '@/lib/http/api';
import { disconnect } from '@/lib/server/classroom';
import { limitAddress } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Forgets the Classroom link on this browser and revokes Google's grant. */
export async function POST(request: NextRequest) {
  const limited = await limitAddress('classroom-disconnect', request, 200, 60_000);
  if (limited) return limited;
  if (!sameOrigin(request)) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  const response = jsonNoStore({ ok: true });
  await disconnect(request, response);
  return response;
}
