import { type NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { guard, jsonNoStore } from '@/lib/http/api';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Signs the student out of every device by revoking all refresh tokens. */
export async function DELETE(request: NextRequest) {
  const auth = await guard(request, { mutate: true });
  if (!auth.ok) return auth.response;
  const supabase = await createClient();
  if (!supabase) return jsonNoStore({ error: 'AUTH_NOT_CONFIGURED' }, 503);

  try {
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) return jsonNoStore({ error: 'AUTH_UNAVAILABLE' }, 503);
  } catch {
    return jsonNoStore({ error: 'AUTH_UNAVAILABLE' }, 503);
  }

  const response = NextResponse.json({ signedOut: true }, { headers: { 'Cache-Control': 'private, no-store, max-age=0' } });
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) response.cookies.delete(cookie.name);
  }
  return response;
}
