'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ProgressRing, Stat, formatDate } from '@/components/ui/display';
import type { TypedSubject } from '@/lib/attendance/typed';
import { attendanceOverview, shownPercent } from '@/lib/attendance/words.mjs';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { useJiitRecord } from '@/lib/client/jiit-record';

/** CGPA and latest SGPA from the synced JIIT results; the saved records only when nothing has synced. */
export function AcademicSnapshot({ fallback }: { fallback: ReactNode }) {
  const record = useJiitRecord();
  const sems = (record?.results?.semesters ?? []).filter(s => s.sgpa != null).sort((a, b) => a.semester - b.semester);
  const latest = sems.at(-1);
  if (!latest) return <>{fallback}</>;
  const credits = sems.reduce((n, s) => n + (s.credits ?? s.earnedCredits ?? 0), 0);
  return (
    <div className="grid grid-2">
      <Stat label="CGPA" value={latest.cgpa?.toFixed(2) ?? '—'} hint={credits ? `${credits} credits, from My JIIT` : 'From My JIIT'} />
      <Stat label={`SGPA · Semester ${latest.semester}`} value={latest.sgpa!.toFixed(2)} hint={<Link href="/academics?tab=forecast">This semester’s prediction</Link>} />
    </div>
  );
}

/** Overall attendance and the subjects that need attention, with what to do about each. Says where the numbers came from. */
export function AttendanceRisk({ typed, empty }: { /** Attendance typed in by the student, used only when nothing has synced. */ typed: TypedSubject[]; empty: ReactNode }) {
  const record = useJiitRecord();
  const history = useAttendanceHistory();
  const portal = (record?.attendance?.subjects ?? []).flatMap(s => (s.held && s.attended !== null ? [{ key: s.subjectId || s.code || s.name, name: s.name, held: s.held, attended: s.attended }] : []));
  if (!portal.length && !typed.length) return <>{empty}</>;
  const overview = attendanceOverview<{ key: string; name: string; held: number; attended: number; target?: number }>(portal.length ? portal : typed, history?.target ?? 75);
  const watch = overview.rows.filter(row => row.standing.status !== 'safe').slice(0, 4);
  const savedAt = portal.length ? record!.attendance!.savedAt : typed.map(s => s.savedAt).sort().at(-1)!;
  return (
    <div className="stack stack-sm">
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <ProgressRing value={overview.pct ?? 0} size={76} stroke={8} label="Overall attendance"><strong>{Math.floor(overview.pct ?? 0)}%</strong></ProgressRing>
        <div style={{ flex: 1 }}>
          <strong className={watch.length ? undefined : 'text-success'}>{overview.summary}</strong>
          <p className="tiny muted">{portal.length ? 'From the JIIT portal, synced' : 'Typed in by you,'} {formatDate(savedAt)}</p>
        </div>
      </div>
      {watch.length > 0 && (
        <ul className="list">
          {watch.map(row => (
            <li key={row.key} className="list-item">
              <div className="list-item-body"><div className="list-item-title truncate">{row.name}</div><div className="list-item-meta">{row.standing.advice}</div></div>
              <span className={`badge ${row.standing.status === 'below' ? 'badge-danger' : 'badge-warm'}`}>{shownPercent(row.standing.pct)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
