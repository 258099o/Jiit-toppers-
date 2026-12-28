'use client';

import { useCallback } from 'react';
import { rateLimitText } from '@/lib/client/api-errors.mjs';
import { request } from '@/lib/client/request';
import { contextOf, markPortalSessionEnded, markPortalSessionRenewed } from '@/lib/client/portal-store';
import type { PortalSession } from '@/lib/portal/protocol.mjs';

const ERRORS: Record<string, string> = {
  SESSION_EXPIRED: 'Your portal session has expired. Connect again to refresh your data.',
  PORTAL_UNREACHABLE: 'The JIIT portal is not responding right now.',
  PORTAL_UNAVAILABLE: 'The JIIT portal is temporarily down.',
};

export type PortalCallResult<T> = { ok: true; data: T } | { ok: false; message: string; expired: boolean };

let renewing: Promise<boolean> | null = null;

/** Asks JIIT to extend the session, once at a time for the whole page. */
export function renewPortalSession(session: PortalSession): Promise<boolean> {
  if (!session.username || !session.tokenDate) return Promise.resolve(false);
  renewing ??= request<{ data: { renewed: boolean } }>('/api/portal/data', { method: 'POST', body: { op: 'renew', ctx: contextOf(session) } })
    .then(result => {
      const renewed = result.ok && result.data.data.renewed;
      if (renewed) markPortalSessionRenewed(session);
      return renewed;
    })
    .finally(() => { window.setTimeout(() => { renewing = null; }, 10_000); });
  return renewing;
}

/** Calls one allow-listed read-only portal operation with the student's own session. */
export async function portalCall<T>(session: PortalSession, body: Record<string, unknown>, retried = false): Promise<PortalCallResult<T>> {
  const result = await request<{ data: T }>('/api/portal/data', { method: 'POST', body: { ...body, ctx: contextOf(session) } });
  if (result.ok) return { ok: true, data: result.data.data };
  // Like JIIT's own pages: on an ended session, ask for more time and try once more.
  if (result.error === 'SESSION_EXPIRED' && !retried) {
    if (await renewPortalSession(session)) return portalCall<T>(session, body, true);
    markPortalSessionEnded(session);
  }
  const expired = result.error === 'SESSION_EXPIRED';
  return { ok: false, expired, message: rateLimitText(result) ?? ERRORS[result.error] ?? (result.message ? `JIIT portal: ${result.message}` : 'Could not load this from the portal.') };
}

export function usePortalCall(session: PortalSession) {
  return useCallback(<T,>(body: Record<string, unknown>) => portalCall<T>(session, body), [session]);
}
