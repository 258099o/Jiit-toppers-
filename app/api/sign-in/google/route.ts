import { type NextRequest } from 'next/server';
import { startGoogleSignIn } from '@/lib/server/google-sign-in';
import { limitPageVisit } from '@/lib/server/ip-throttle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Sends a student to Google to choose an account. Google returns to /api/classroom/callback. */
export async function GET(request: NextRequest) {
  // A whole hostel can share one address, so this is generous.
  const limited = await limitPageVisit('signin:google', request, 300, 60_000);
  if (limited) return limited;
  return startGoogleSignIn(request);
}
