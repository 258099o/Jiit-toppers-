'use client';

import { useCallback } from 'react';
import { request } from '@/lib/client/request';
import { contextOf } from '@/lib/client/portal-store';
import type { PortalSession } from '@/lib/portal/protocol.mjs';

const ERRORS: Record<string, string> = {
  SESSION_EXPIRED: 'Your portal session has expired. Connect again to refresh your data.',
  PORTAL_UNREACHABLE: 'The JIIT portal is not responding right now.',
  PORTAL_UNAVAILABLE: 'The JIIT portal is temporarily down.',
  RATE_LIMITED: 'Too many requests. Wait a few minutes.',
};

export type PortalCallResult<T> = { ok: true; data: T } | { ok: false; message: string; expired: boolean };

/** Calls one allow-listed read-only portal operation with the student's own session. */
export async function portalCall<T>(session: PortalSession, body: Record<string, unknown>): Promise<PortalCallResult<T>> {
  const result = await request<{ data: T }>('/api/portal/data', { method: 'POST', body: { ...body, ctx: contextOf(session) } });
  if (result.ok) return { ok: true, data: result.data.data };
  const expired = result.error === 'SESSION_EXPIRED';
  return { ok: false, expired, message: ERRORS[result.error] ?? (result.message ? `JIIT portal: ${result.message}` : 'Could not load this from the portal.') };
}

export function usePortalCall(session: PortalSession) {
  return useCallback(<T,>(body: Record<string, unknown>) => portalCall<T>(session, body), [session]);
}
