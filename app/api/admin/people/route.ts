import { type NextRequest } from 'next/server';
import { databaseUnavailable, guard, jsonNoStore } from '@/lib/http/api';
import { findPeople } from '@/lib/server/people';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Accounts matching a name or email; with no search, everyone who is more than a student. Admins only. */
export async function GET(request: NextRequest) {
  const auth = await guard(request, { role: 'ADMIN', rateLimit: { scope: 'admin-people:search', max: 60, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  try {
    return jsonNoStore({ people: await findPeople(request.nextUrl.searchParams.get('q')?.trim().slice(0, 80) ?? '') });
  } catch {
    return databaseUnavailable();
  }
}
