import { NextResponse, type NextRequest } from 'next/server';
import { getViewer } from '@/lib/auth/viewer';
import { allowAsync } from '@/lib/server/ip-throttle'
import { searchContent } from '@/lib/server/search';

export type { SearchHit } from '@/lib/server/search';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Content search for the search panel (see searchContent for what is included). */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ q, hits: [] });
  if (!(await allowAsync('search', request, 60, 60_000))) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  const signedIn = Boolean((await getViewer()).user);
  const hits = await searchContent(q, signedIn);
  return NextResponse.json({ q, hits: hits ?? [], ...(hits ? {} : { unavailable: true }) }, { headers: { 'Cache-Control': 'private, max-age=30' } });
}
