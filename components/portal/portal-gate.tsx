'use client';

import { useSyncExternalStore } from 'react';
import { SkeletonCard } from '@/components/ui/display';
import { isExpired, usePortalSession } from '@/lib/client/portal-store';
import { PortalConnect } from './portal-connect';
import { PortalWorkspace } from './portal-workspace';

const noop = () => () => {};

/** Chooses between the connect form and the connected workspace. Session state is client-only. */
export function PortalGate({ suggestedEnrollment = null }: { suggestedEnrollment?: string | null }) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const session = usePortalSession();
  if (!hydrated) return <SkeletonCard lines={6} />;
  return session && !isExpired(session) ? <PortalWorkspace session={session} /> : <PortalConnect suggestedEnrollment={suggestedEnrollment} />;
}
