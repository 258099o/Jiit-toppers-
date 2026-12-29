'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CalendarCheck, PencilLine, Plane, RefreshCw } from 'lucide-react';
import { EmptyState, ProgressRing, formatDate } from '@/components/ui/display';
import { rememberTarget, useAttendanceHistory } from '@/lib/client/attendance-history';
import { useJiitRecord } from '@/lib/client/jiit-record';
import { forecastAttendance, semesterEnd } from '@/lib/attendance/forecast.mjs';
import { subjectKey, subjectSeries } from '@/lib/attendance/history.mjs';
import { attendanceOverview, shownPercent } from '@/lib/attendance/words.mjs';
import { istYmd } from '@/lib/calendar/festivals.mjs';
import type { TypedSubject } from '@/lib/attendance/typed';
import { StandingBadge } from './standing-badge';
import styles from './attendance-view.module.css';

const TARGETS = [60, 65, 70, 75, 80, 85, 90];
const when = (iso: string) => formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

type Row = { key: string; code: string; name: string; held: number; attended: number; target?: number; note?: string | null };

function Subjects({ rows, target, label }: { rows: Row[]; target: number; label: string }) {
  return (
    <ul className={styles.rows} aria-label={label}>
      {attendanceOverview(rows, target).rows.map(row => (
        <li key={row.key} className={styles.row}>
          <div className={styles.name}><strong>{row.name}</strong>{row.code && row.code !== row.name && <span className="small muted"> {row.code}</span>}</div>
          <div className={styles.numbers}><strong>{shownPercent(row.standing.pct)}</strong> <span className="small muted">{row.attended} of {row.held}</span></div>
          <div className={`${styles.wide} ${styles.bar}`} aria-hidden="true">
            <div className={styles.fill} data-status={row.standing.status} style={{ width: `${Math.min(100, row.standing.pct)}%` }} />
            <span className={styles.mark} style={{ left: `${Math.min(99, row.target ?? target)}%` }} />
          </div>
          <p className={`small ${styles.wide}`}><StandingBadge standing={row.standing} /> {row.standing.advice}</p>
          {row.note && <p className={`small muted ${styles.wide}`}><span className="badge">Estimate</span> {row.note}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Attendance in one place. Portal counts, typed-in counts and estimates are always named as what they are. */
export function AttendanceView({ typed, signedIn }: { /** Null when the saved records could not be read. */ typed: { term: string; subjects: TypedSubject[] } | null; signedIn: boolean }) {
  const record = useJiitRecord();
  const history = useAttendanceHistory();
  const [picked, setPicked] = useState<number | null>(null);
  const target = picked ?? history?.target ?? 75;
  const today = istYmd();
  const end = semesterEnd(today);

  const portal: Row[] = (record?.attendance?.subjects ?? []).flatMap(subject => {
    if (!subject.held || subject.attended === null) return [];
    // Counts from weeks ago may belong to a semester that has ended, so nothing is guessed from them.
    const fresh = Date.parse(today) - Date.parse(record!.attendance!.savedAt) < 21 * 86_400_000;
    const series = subjectSeries(history, subjectKey(subject));
    const forecast = forecastAttendance(series.length ? series : [{ date: today, held: subject.held, attended: subject.attended }], { today, end, target });
    const note = !fresh || !forecast || forecast.classesLeft <= 0 ? null
      : `About ${forecast.projected}% by ${formatDate(end, { day: 'numeric', month: 'long' })}, if you attend as you have so far.${forecast.needOfLeft && forecast.needOfLeft.attend > 0 ? forecast.needOfLeft.possible ? ` Around ${forecast.needOfLeft.attend} of the ${forecast.needOfLeft.outOf} classes left would keep you at ${target}%.` : ` ${target}% looks out of reach this semester.` : ''}`;
    return [{ key: subject.subjectId || subject.code || subject.name, code: subject.code, name: subject.name, held: subject.held, attended: subject.attended, note }];
  });
  const mine = typed?.subjects ?? [];
  const main: Row[] = portal.length ? portal : mine;
  const overview = attendanceOverview(main, target);

  if (!main.length) {
    return (
      <div className="stack">
        {signedIn && !typed && <div className="notice notice-warning" role="status"><div><strong>The attendance you typed in could not be loaded.</strong><p className="small">Try again in a moment.</p></div></div>}
        <EmptyState icon={CalendarCheck} title="No attendance yet" description="Connect My JIIT to bring in your real counts, or type in the classes held and attended yourself.">
          <Link href="/portal" className="btn btn-brand"><RefreshCw size={16} aria-hidden="true" /> Connect My JIIT</Link>
          <Link href="/academics?tab=records" className="btn btn-secondary"><PencilLine size={16} aria-hidden="true" /> Type it in</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="stack stack-lg">
      <section className="card stack" aria-labelledby="attendance-overall">
        <div className={styles.top}>
          <ProgressRing value={overview.pct ?? 0} size={96} label="Overall attendance"><strong>{overview.pct === null ? '—' : shownPercent(overview.pct)}</strong></ProgressRing>
          <div>
            <h2 className="h4" id="attendance-overall">Overall attendance</h2>
            <p>{overview.summary}</p>
            <p className="small muted">{overview.attended} of {overview.held} classes, {portal.length ? 'from the JIIT portal' : 'typed in by you'}</p>
          </div>
          {portal.length > 0 && (
            <label className={`field ${styles.target}`}>
              <span className="field-label">Target</span>
              <select className="select select-sm" value={target} onChange={event => { const next = Number(event.target.value); setPicked(next); rememberTarget(next); }}>
                {[...new Set([...TARGETS, target])].sort((a, b) => a - b).map(value => <option key={value} value={value}>{value}%</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="row"><Link href="/timetable#leave" className="btn btn-secondary btn-sm"><Plane size={15} aria-hidden="true" /> Plan a day off</Link></div>
      </section>

      {portal.length > 0 && (
        <section className="card stack stack-sm" aria-labelledby="attendance-portal">
          <h2 className="h4" id="attendance-portal">From the JIIT portal</h2>
          <p className="small muted">Counts last synced {when(record!.attendance!.savedAt)}. <Link href="/portal">Sync again</Link>. Lines marked Estimate are our own guess from these counts, not JIIT’s.</p>
          <Subjects rows={portal} target={target} label="Attendance from the JIIT portal" />
        </section>
      )}

      {mine.length > 0 && (
        <section className="card stack stack-sm" aria-labelledby="attendance-typed">
          <h2 className="h4" id="attendance-typed">Typed in by you</h2>
          <p className="small muted">{typed!.term}, last changed {when(mine.map(subject => subject.savedAt).sort().at(-1)!)}. These are your own numbers, not official ones. <Link href="/academics?tab=records">Change them</Link></p>
          <Subjects rows={mine} target={target} label="Attendance typed in by you" />
        </section>
      )}
    </div>
  );
}
