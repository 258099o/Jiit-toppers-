'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent } from 'react';
import { useToast } from '@/components/ui/toast';
import { autofillProfile } from '@/lib/client/autofill';
import { listenToAddon } from '@/lib/client/connect-addon';
import { currentJiitRecord } from '@/lib/client/jiit-record';
import { currentPortalSession, isExpired, savePortalSession, stayConnectedPreference } from '@/lib/client/portal-store';
import { syncEverything } from '@/lib/client/portal-sync';
import { isAnotherStudent, parseHandoff } from '@/lib/portal/handoff.mjs';

/**
 * Takes a JIIT session from wherever it arrives, on any page: the Connect
 * add-on, or a link made by the "Send to JIIT Toppers" bookmark.
 */
export function PortalBridge() {
  const router = useRouter();
  const toast = useToast();

  const take = useEffectEvent((handoff: string, from: 'add-on' | 'link') => {
    const session = parseHandoff(handoff);
    if (!session) { toast.error('Couldn’t connect', 'No JIIT session came through. Sign in on the JIIT portal, then connect again.'); return; }
    if (isExpired(session)) { toast.error('That JIIT session has already ended', 'Sign in on the JIIT portal again, then connect.'); return; }
    if (from === 'add-on') {
      const current = currentPortalSession();
      if (current && current.token === session.token && !isExpired(current)) return;
      // On a shared computer someone else may sign in to JIIT; their data must not mix with this student's.
      if (isAnotherStudent(currentJiitRecord(), session)) {
        toast.error('A different JIIT account signed in', 'My JIIT was left as it is. Sign out of JIIT Toppers first to connect another student.');
        return;
      }
    }
    savePortalSession(session, { stayConnected: stayConnectedPreference() });
    toast.success('My JIIT connected', session.name ? `Signed in as ${session.name}.` : 'Your portal data is loading.');
    void autofillProfile({ name: session.name }).then(filled => { if (filled.length) router.refresh(); });
    void syncEverything(session).then(result => {
      if (result.synced.length) toast.success('Synced from JIIT', `Saved your ${result.synced.join(', ')}.`);
    });
  });

  useEffect(() => listenToAddon(handoff => take(handoff, 'add-on')), []);

  useEffect(() => {
    const fromLink = () => {
      const { hash, pathname, search } = window.location;
      if (!hash.includes('jiit=')) return;
      // Drop the session from the address bar and history either way.
      window.history.replaceState(null, '', pathname + search);
      take(hash, 'link');
    };
    fromLink();
    window.addEventListener('hashchange', fromLink);
    return () => window.removeEventListener('hashchange', fromLink);
  }, []);

  return null;
}
