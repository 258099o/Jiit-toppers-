'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CalendarDays, CalendarRange, Calculator, ChevronDown, ChevronUp, Link2, NotebookTabs, UserRound } from 'lucide-react';
import { PortalAttendance } from './portal-attendance';
import { PortalConnect } from './portal-connect';
import { DailyBrief } from '@/components/automation/daily-brief';
import { PortalRecord } from './portal-record';

export type PortalAccount = { firstName: string | null; branch: string | null; semester: number | null };

const TOOLS = [
  { href: '/timetable', label: 'Timetable', icon: CalendarDays },
  { href: '/exams', label: 'Exam planner', icon: NotebookTabs },
  { href: '/academics?tab=forecast', label: 'Grade predictor', icon: Calculator },
  { href: '/calendar', label: 'Academic calendar', icon: CalendarRange },
];

/**
 * My JIIT for a signed-in student who hasn't connected the JIIT portal on
 * this device: their own page first, with attendance from the last sync
 * (kept with their account), and the portal connection as an optional extra.
 */
export function PortalHome({ account, openConnect = false }: { account: PortalAccount; openConnect?: boolean }) {
  const [connecting, setConnecting] = useState(openConnect);
  const details = [account.branch, account.semester ? `Semester ${account.semester}` : null].filter(Boolean).join(' · ');

  return (
    <div className="stack stack-lg">
      <section className="card portal-identity" aria-label="Your details">
        <span className="icon-tile icon-tile-lg" aria-hidden="true"><UserRound size={22} /></span>
        <div className="stack stack-sm" style={{ flex: 1, minWidth: 0 }}>
          <strong>{account.firstName ? `Hi, ${account.firstName}` : 'Your JIIT page'}</strong>
          <span className="small muted">{details || <>Add your branch and semester in your <Link href="/account">profile</Link>.</>}</span>
        </div>
        <Link href="/account" className="btn btn-ghost btn-sm">Edit profile</Link>
      </section>

      <DailyBrief compact />

      <PortalAttendance />

      <PortalRecord />

      <nav className="portal-home-tools" aria-label="Your tools">
        {TOOLS.map(tool => (
          <Link key={tool.href} href={tool.href} className="card portal-home-tool"><tool.icon size={18} aria-hidden="true" /> {tool.label}</Link>
        ))}
      </nav>

      <section className="card stack portal-home-connect" aria-labelledby="portal-link-title">
        <div className="row" style={{ gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <span className="icon-tile" aria-hidden="true"><Link2 size={18} /></span>
          <div className="stack stack-sm" style={{ flex: 1 }}>
            <h2 id="portal-link-title" className="h4">Bring your data from the JIIT portal (optional)</h2>
            <p className="small muted">Attendance, results and your datesheet come from JIIT’s own portal, where you sign in with your college Google account. Connect it with the add-on, or import a page you copied.</p>
          </div>
          <button type="button" className="btn btn-sm btn-brand" aria-expanded={connecting} aria-controls="portal-connect-panel" onClick={() => setConnecting(value => !value)}>
            {connecting ? <>Hide <ChevronUp size={14} aria-hidden="true" /></> : <>Connect <ChevronDown size={14} aria-hidden="true" /></>}
          </button>
        </div>
        {connecting && <div id="portal-connect-panel"><PortalConnect /></div>}
      </section>
    </div>
  );
}
