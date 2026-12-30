'use client';

import { useSyncExternalStore } from 'react';
import { SkeletonCard } from '@/components/ui/display';
import { isExpired, usePortalSession } from '@/lib/client/portal-store';
import { sharedResult } from '@/lib/client/shared-import';
import { PortalAttendance } from './portal-attendance';
import { PortalConnect } from './portal-connect';
import { PortalImport } from './portal-import';
import { PortalRecord } from './portal-record';
import { PortalWorkspace } from './portal-workspace';
import { PortalHome, type PortalAccount } from './portal-home';

const noop = () => () => {};

/**
 * Chooses between the connect form and the connected workspace. Session state
 * is client-only. Signed-in students see their own page first; the portal form
 * is only for those who choose to connect. A page shared to the installed app
 * opens first, whichever of these follows.
 */
export function PortalGate({ account = null, openConnect = false, shared }: { account?: PortalAccount | null; openConnect?: boolean; shared?: string }) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const session = usePortalSession();
  if (!hydrated) return <SkeletonCard lines={6} />;
  const arrived = sharedResult(shared);
  const view = session && !isExpired(session) ? <PortalWorkspace session={session} />
    : account ? <PortalHome account={account} openConnect={openConnect} />
    // Signed out, what was imported or synced on this device still shows.
    : <div className="stack stack-lg"><PortalAttendance hideEmpty /><PortalRecord /><PortalConnect /></div>;
  if (!arrived) return view;
  return (
    <div className="stack stack-lg">
      <section className="card stack" aria-labelledby="portal-shared-title">
        <h2 id="portal-shared-title" className="h4">Shared to My JIIT</h2>
        <PortalImport shared={arrived} />
      </section>
      {view}
    </div>
  );
}
