'use client';

import { useSyncExternalStore } from 'react';
import { SkeletonCard } from '@/components/ui/display';
import { isExpired, usePortalSession } from '@/lib/client/portal-store';
import { PortalConnect } from './portal-connect';
import { PortalWorkspace } from './portal-workspace';
import { PortalHome, type PortalAccount } from './portal-home';

const noop = () => () => {};

/**
 * Chooses between the connect form and the connected workspace. Session state
 * is client-only. Signed-in students see their own page first; the portal form
 * is only for those who choose to connect.
 */
export function PortalGate({ account = null, openConnect = false }: { account?: PortalAccount | null; openConnect?: boolean }) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const session = usePortalSession();
  if (!hydrated) return <SkeletonCard lines={6} />;
  if (session && !isExpired(session)) return <PortalWorkspace session={session} />;
  if (account) return <PortalHome account={account} openConnect={openConnect} />;
  return <PortalConnect />;
}
