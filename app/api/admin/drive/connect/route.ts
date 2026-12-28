import { type NextRequest } from 'next/server';
import { guard } from '@/lib/http/api';
import { startDriveConnect } from '@/lib/server/vault-drive';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Sends an admin to Google to connect a Drive account. */
export async function GET(request: NextRequest) {
  const auth = await guard(request, { role: 'ADMIN', rateLimit: { max: 10, windowMs: 60_000 } });
  if (!auth.ok) return auth.response;
  return startDriveConnect(request);
}
