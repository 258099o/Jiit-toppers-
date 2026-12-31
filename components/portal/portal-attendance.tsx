'use client';

import { useMemo } from 'react';
import { CalendarDays } from 'lucide-react';
import { EmptyState, formatDate } from '@/components/ui/display';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { useJiitRecord } from '@/lib/client/jiit-record';
import { attendanceRisk, latestSubjects, subjectKey } from '@/lib/attendance/history.mjs';

const short = (date: string) => formatDate(date, { day: 'numeric', month: 'short' });

/** Where saved data came from. Imported data is never called synced or live. */
export function SavedFrom({ savedAt, source }: { savedAt: string; source?: 'import' }) {
  return <span className="tiny muted">{source === 'import' ? `Imported by you on ${short(savedAt)}` : `Synced ${formatDate(savedAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}</span>;
}

/** The last saved attendance: from a sync, or a page the student imported. */
export function PortalAttendance({ hideEmpty = false }: { hideEmpty?: boolean }) {
  const history = useAttendanceHistory();
  const saved = useJiitRecord()?.attendance;
  const imported = saved?.source === 'import' ? saved : null;
  const target = history?.target ?? 75;
  // An import may have percentages without class counts, which the day-by-day history leaves out.
  const counted = useMemo(() => (imported
    ? imported.subjects.flatMap(s => (s.held && s.attended !== null ? [{ key: subjectKey(s), name: s.name, held: s.held, attended: s.attended, date: undefined }] : []))
    : latestSubjects(history)), [history, imported]);
  const risk = useMemo(() => attendanceRisk(counted, target), [counted, target]);
  const ordered = [...risk.below, ...risk.atRisk, ...risk.safe];
  const percentOnly = (imported?.subjects ?? []).filter(s => !(s.held && s.attended !== null) && s.percentage !== null).sort((a, b) => a.percentage! - b.percentage!);
  const lastDate = counted.reduce<string | null>((latest, row) => (row.date && (!latest || row.date > latest) ? row.date : latest), null);
  const empty = !ordered.length && !percentOnly.length;
  if (empty && hideEmpty) return null;

  return (
    <section className="card stack" aria-labelledby="portal-attendance-title">
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <h2 id="portal-attendance-title" className="h4">Attendance</h2>
        {!empty && <span className="tiny muted">{imported ? `Imported by you on ${short(imported.savedAt)}` : lastDate && `Last synced ${short(lastDate)}`} · target {target}%</span>}
      </div>
      {empty ? (
        <EmptyState icon={CalendarDays} title="No attendance yet" description="Connect the JIIT portal, or import its attendance page. It is saved here and on your other devices, with your datesheet, marks and results." />
      ) : (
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
          {percentOnly.map(row => (
            <li key={subjectKey(row)} className={row.percentage! < target ? 'is-below' : 'is-safe'}>
              <span className="truncate">{row.name}</span>
              <strong>{row.percentage!.toFixed(0)}%</strong>
              <span className="tiny muted">{row.percentage! < target ? `Below ${target}%` : `At or above ${target}%`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
