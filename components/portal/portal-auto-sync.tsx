'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { currentAttendanceSnapshot, currentPortalSession, isExpired, saveAttendanceSnapshot } from '@/lib/client/portal-store';
import { rememberAttendance } from '@/lib/client/attendance-history';
import { autofillProfile } from '@/lib/client/autofill';
import { semesterFromPortal } from '@/lib/profile/autofill.mjs';
import type { PortalSemester, SubjectAttendance } from '@/lib/portal/protocol.mjs';
import { portalCall } from './use-portal-call';

const EVERY_MS = 30 * 60 * 1000;
const LOCK_KEY = 'jiit-toppers:portal-sync-at:v1';

/**
 * Keeps My JIIT data fresh without the student opening the portal page:
 * while their own portal session is valid, attendance and the current
 * semester are refreshed at most every 30 minutes and whenever the tab comes
 * back into view. JIIT asks for a captcha at every sign-in, so when its
 * session ends we can only invite the student to reconnect.
 */
export function PortalAutoSync() {
  const pathname = usePathname();
  const router = useRouter();
  const [needsReconnect, setNeedsReconnect] = useState(false);

  const sync = useEffectEvent(async () => {
    if (pathname?.startsWith('/portal')) return; // the portal page loads everything itself
    const session = currentPortalSession();
    if (!session) return;
    if (isExpired(session)) { setNeedsReconnect(true); return; }
    const last = currentAttendanceSnapshot()?.savedAt;
    let lockedAt = 0;
    try { lockedAt = Number(window.localStorage.getItem(LOCK_KEY) ?? 0); } catch { /* storage blocked */ }
    const since = Math.max(last ? new Date(last).getTime() : 0, lockedAt);
    if (Date.now() - since < EVERY_MS) return;
    try { window.localStorage.setItem(LOCK_KEY, String(Date.now())); } catch { /* storage blocked */ }

    const meta = await portalCall<{ styNumber: string; semesters: PortalSemester[] }>(session, { op: 'attendance-meta' });
    if (!meta.ok) { if (meta.expired) setNeedsReconnect(true); return; }
    const current = semesterFromPortal(meta.data.styNumber);
    if (current) {
      void autofillProfile({ currentSemester: current }).then(filled => { if (filled.length) router.refresh(); });
    }
    const semester = meta.data.semesters[0];
    if (!semester) return;
    const result = await portalCall<SubjectAttendance[]>(session, { op: 'attendance', semester, styNumber: meta.data.styNumber });
    if (!result.ok) { if (result.expired) setNeedsReconnect(true); return; }
    saveAttendanceSnapshot({ semesterCode: semester.code, savedAt: new Date().toISOString(), subjects: result.data });
    rememberAttendance(semester.code, result.data);
  });

  useEffect(() => {
    const run = () => { if (document.visibilityState === 'visible') void sync(); };
    const first = window.setTimeout(run, 4000); // after the page has settled
    const timer = window.setInterval(run, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', run);
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', run); };
  }, []);

  if (!needsReconnect || pathname?.startsWith('/portal')) return null;
  return (
    <div className="portal-reconnect" role="status">
      <RefreshCw size={16} aria-hidden="true" />
      <span>Your JIIT portal session ended, so attendance stopped syncing.</span>
      <Link href="/portal?connect=1" className="btn btn-sm btn-brand">Reconnect</Link>
      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Dismiss" onClick={() => setNeedsReconnect(false)}><X size={14} aria-hidden="true" /></button>
    </div>
  );
}
