'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CalendarDays, CalendarRange, Calculator, ChevronDown, ChevronUp, Link2, NotebookTabs, UserRound } from 'lucide-react';
import { EmptyState, formatDate } from '@/components/ui/display';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { attendanceRisk, latestSubjects } from '@/lib/attendance/history.mjs';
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
  const history = useAttendanceHistory();
  const target = history?.target ?? 75;
  const rows = useMemo(() => latestSubjects(history), [history]);
  const risk = useMemo(() => attendanceRisk(rows, target), [rows, target]);
  const ordered = [...risk.below, ...risk.atRisk, ...risk.safe];
  const lastDate = rows.reduce<string | null>((latest, row) => (row.date && (!latest || row.date > latest) ? row.date : latest), null);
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

      <section className="card stack" aria-labelledby="portal-attendance-title">
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
          <h2 id="portal-attendance-title" className="h4">Attendance</h2>
          {lastDate && <span className="tiny muted">Last synced {formatDate(lastDate, { day: 'numeric', month: 'short' })} · target {target}%</span>}
        </div>
        {ordered.length ? (
          <ul className="portal-home-attendance">
            {ordered.map(row => (
              <li key={row.key} className={row.pct < target ? 'is-below' : row.canMiss === 0 ? 'is-risk' : 'is-safe'}>
                <span className="truncate">{row.name}</span>
                <strong>{row.pct.toFixed(0)}%</strong>
                <span className="tiny muted">
                  {row.pct < target ? `Attend the next ${row.mustAttend ?? '–'} to reach ${target}%` : row.canMiss === 0 ? 'Don’t miss the next class' : `Can miss ${row.canMiss}`}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={CalendarDays} title="No attendance yet" description="Connect the JIIT portal once. Your attendance, datesheet, marks and results are saved here and on your other devices, and refresh whenever JIIT’s session is open." />
        )}
      </section>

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
            <h2 id="portal-link-title" className="h4">Live data from the JIIT portal (optional)</h2>
            <p className="small muted">Live attendance, results and your datesheet come from JIIT’s own portal. Sign in there with your college Google account and send the session here in one tap; it then syncs by itself until JIIT ends the session.</p>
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
