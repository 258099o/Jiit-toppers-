import { NextResponse, type NextRequest } from 'next/server';
import { startGoogleSignIn } from '@/lib/server/google-sign-in';
import { allowAsync } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Sends a student to Google to choose an account. Google returns to /api/classroom/callback. */
export async function GET(request: NextRequest) {
  // A whole hostel can share one address, so this is generous.
  if (!(await allowAsync('signin:google', request, 60, 60_000))) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429, headers: { 'Cache-Control': 'no-store' } });
  return startGoogleSignIn(request);
}
