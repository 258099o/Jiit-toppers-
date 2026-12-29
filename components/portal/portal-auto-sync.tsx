'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { currentAttendanceSnapshot, currentPortalSession, isExpired } from '@/lib/client/portal-store';
import { currentJiitRecord } from '@/lib/client/jiit-record';
import { syncEverything } from '@/lib/client/portal-sync';
import { renewPortalSession } from './use-portal-call';
import { autofillProfile } from '@/lib/client/autofill';
import { semesterFromPortal } from '@/lib/profile/autofill.mjs';

const EVERY_MS = 30 * 60 * 1000;
const LOCK_KEY = 'jiit-toppers:portal-sync-at:v1';

/**
 * Keeps My JIIT data fresh on every page: while the student's own portal
 * session is valid, attendance, the datesheet, marks and results are
 * refreshed at most every 30 minutes and whenever the tab comes
 * back into view. JIIT asks for a captcha at every sign-in, so when its
 * session ends we can only invite the student to reconnect.
 */
export function PortalAutoSync() {
  const pathname = usePathname();
  const router = useRouter();
  const [needsReconnect, setNeedsReconnect] = useState(false);

  const sync = useEffectEvent(async () => {
    const session = currentPortalSession();
    if (!session) return;
    if (isExpired(session) && !(await renewPortalSession(session))) { setNeedsReconnect(true); return; }
    // An import is not a sync, so it never holds one back.
    const snapshot = currentAttendanceSnapshot();
    const last = snapshot?.source === 'import' ? undefined : snapshot?.savedAt;
    let lockedAt = 0;
    try { lockedAt = Number(window.localStorage.getItem(LOCK_KEY) ?? 0); } catch { /* storage blocked */ }
    const since = Math.max(last ? new Date(last).getTime() : 0, lockedAt);
    if (Date.now() - since < EVERY_MS) return;
    try { window.localStorage.setItem(LOCK_KEY, String(Date.now())); } catch { /* storage blocked */ }

    const result = await syncEverything(session);
    if (result.expired) { setNeedsReconnect(true); return; }
    const current = currentJiitRecord()?.attendance;
    if (current) {
      const semester = semesterFromPortal(current.styNumber);
      if (semester) void autofillProfile({ currentSemester: semester }).then(filled => { if (filled.length) router.refresh(); });
    }
  });

  useEffect(() => {
    const run = () => { if (document.visibilityState === 'visible') void sync(); };
    const first = window.setTimeout(run, 4000); // after the page has settled
    const timer = window.setInterval(run, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', run);
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', run); };
  }, []);

  // Not on the home page: it shows what matters today, not what needs reconnecting.
  if (!needsReconnect || pathname === '/' || pathname?.startsWith('/portal')) return null;
  return (
    <div className="portal-reconnect" role="status">
      <RefreshCw size={16} aria-hidden="true" />
      <span>Your JIIT portal session ended, so attendance stopped syncing.</span>
      <Link href="/portal?connect=1" className="btn btn-sm btn-brand">Reconnect</Link>
      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Dismiss" onClick={() => setNeedsReconnect(false)}><X size={14} aria-hidden="true" /></button>
    </div>
  );
}
