import { NextResponse, type NextRequest } from 'next/server';
import { getViewer } from '@/lib/auth/viewer';
import { limitAddress, limitCaller } from '@/lib/server/ip-throttle';
import { searchContent } from '@/lib/server/search';

export type { SearchHit } from '@/lib/server/search';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Content search for the search panel (see searchContent for what is included). */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ q, hits: [] });
  const crowded = await limitAddress('search', request, 1_200, 60_000);
  if (crowded) return crowded;
  const user = (await getViewer()).user;
  const over = await limitCaller('search', request, user?.id, { account: 60, visitors: 300, windowMs: 60_000 });
  if (over) return over;
  const hits = await searchContent(q, Boolean(user));
  return NextResponse.json({ q, hits: hits ?? [], ...(hits ? {} : { unavailable: true }) }, { headers: { 'Cache-Control': 'private, max-age=30' } });
}
