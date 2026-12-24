'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/toast';
import { autofillProfile } from '@/lib/client/autofill';
import { parseHandoff } from '@/lib/portal/handoff.mjs';
import { syncEverything } from '@/lib/client/portal-sync';
import { SkeletonCard } from '@/components/ui/display';
import { isExpired, savePortalSession, stayConnectedPreference, usePortalSession } from '@/lib/client/portal-store';
import { PortalConnect } from './portal-connect';
import { PortalWorkspace } from './portal-workspace';
import { PortalHome, type PortalAccount } from './portal-home';

const noop = () => () => {};

/** Chooses between the connect form and the connected workspace. Session state is client-only. */
/** Signed-in students see their own page first; the portal form is only for those who choose to connect. */
function useHandoffImport() {
  const router = useRouter();
  const toast = useToast();
  useEffect(() => {
    const take = () => {
      if (!window.location.hash.includes('jiit=')) return;
      const session = parseHandoff(window.location.hash);
      // Drop the session from the address bar and history either way.
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      if (!session) { toast.error('Couldn’t connect', 'That link didn’t carry a JIIT session. Sign in on the JIIT portal, then tap the bookmark again.'); return; }
      if (isExpired(session)) { toast.error('That JIIT session has already ended', 'Sign in on the JIIT portal again, then tap the bookmark.'); return; }
      savePortalSession(session, { stayConnected: stayConnectedPreference() });
      toast.success('My JIIT connected', session.name ? `Signed in as ${session.name}.` : 'Your portal data is loading.');
      void autofillProfile({ name: session.name }).then(filled => { if (filled.length) router.refresh(); });
      void syncEverything(session).then(result => {
        if (result.synced.length) toast.success('Synced from JIIT', `Saved your ${result.synced.join(', ')}. They stay here and on your other devices.`);
      });
    };
    take();
    window.addEventListener('hashchange', take);
    return () => window.removeEventListener('hashchange', take);
  }, [router, toast]);
}

export function PortalGate({ account = null, openConnect = false }: { account?: PortalAccount | null; openConnect?: boolean }) {
  useHandoffImport();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const session = usePortalSession();
  if (!hydrated) return <SkeletonCard lines={6} />;
  if (session && !isExpired(session)) return <PortalWorkspace session={session} />;
  if (account) return <PortalHome account={account} openConnect={openConnect} />;
  return <PortalConnect />;
}
