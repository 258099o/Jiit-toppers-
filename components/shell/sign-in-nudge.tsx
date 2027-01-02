'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BookOpen, CalendarCheck, GraduationCap, LayoutDashboard } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { GoogleLink } from './google-link';
import type { ViewerState } from '@/lib/auth/viewer';

const KEY = 'jt-signin-nudge';
const QUIET_DAYS = 7;
const SKIP = ['/sign-in', '/auth', '/account', '/settings'];

const PERKS = [
  { icon: GraduationCap, text: 'Your attendance, datesheet and results from the JIIT portal' },
  { icon: BookOpen, text: 'Notes and papers for your own semester and branch' },
  { icon: CalendarCheck, text: 'Your exams, deadlines and Google Classroom work in one list' },
  { icon: LayoutDashboard, text: 'A dashboard and assistant that know your semester' },
];

/**
 * Asks signed-out visitors, once a week at most, to sign in. Waits twenty
 * seconds so it never covers the page someone just opened, and stays away
 * from the sign-in and account pages.
 */
export function SignInNudge({ state }: { state: ViewerState }) {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (state !== 'signed-out' || SKIP.some(p => pathname.startsWith(p))) return;
    let last = 0;
    try { last = Number(window.localStorage.getItem(KEY)) || 0; } catch { /* storage blocked */ }
    if (Date.now() - last < QUIET_DAYS * 864e5) return;
    // Do not place a second modal over a timetable picker or another dialog.
    // Also avoid interrupting a student who is entering or editing a field.
    let timer: number;
    const showWhenIdle = () => {
      const hasModal = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'))
        .some(dialog => dialog.getClientRects().length > 0);
      const editing = document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
      if (hasModal || editing || document.hidden) {
        timer = window.setTimeout(showWhenIdle, 1000);
        return;
      }
      setOpen(true);
    };
    timer = window.setTimeout(showWhenIdle, 20_000);
    return () => window.clearTimeout(timer);
  }, [state, pathname]);

  const remember = () => { try { window.localStorage.setItem(KEY, String(Date.now())); } catch { /* storage blocked */ } };
  const close = () => { setOpen(false); remember(); };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Sign in for the full experience"
      description="Use your college Google account, or get a one-time code by email. No password."
      footer={
        <div className="row" style={{ gap: 8, justifyContent: 'flex-end', width: '100%' }}>
          <button type="button" className="btn btn-ghost" onClick={close}>Not now</button>
          <Link href={`/sign-in?next=${encodeURIComponent(pathname)}`} className="btn btn-secondary" onClick={close}>Email code</Link>
          <span onClickCapture={remember}><GoogleLink next={pathname} /></span>
        </div>
      }
    >
      <ul className="nudge-perks">
        {PERKS.map(perk => (
          <li key={perk.text}><perk.icon size={17} aria-hidden="true" /> <span>{perk.text}</span></li>
        ))}
      </ul>
      <p className="tiny muted" style={{ margin: 0 }}>Calendar, mess menu, calculators and search work without an account.</p>
    </Dialog>
  );
}
