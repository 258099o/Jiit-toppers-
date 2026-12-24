'use client';

import Link from 'next/link';
import { CalendarCheck, TriangleAlert } from 'lucide-react';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { attendanceRisk, latestSubjects } from '@/lib/attendance/history.mjs';

const ago = (date: string) => {
  const days = Math.round((Date.now() - Date.parse(`${date}T12:00:00+05:30`)) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};

/**
 * Early warnings from the last attendance the student loaded from the portal:
 * subjects under their target, and ones a single absence would push under it.
 */
export function AttendanceAlerts({ compact = false }: { compact?: boolean }) {
  const history = useAttendanceHistory();
  if (!history) {
    return compact ? <p className="small muted" style={{ margin: 0 }}>Open <Link href="/portal">My JIIT</Link> once to see attendance warnings here.</p> : null;
  }
  const rows = latestSubjects(history);
  const target = history.target ?? 75;
  const { below, atRisk } = attendanceRisk(rows, target);
  const updated = rows.reduce((max, row) => (row.date && row.date > max ? row.date : max), '');
  if (!below.length && !atRisk.length) {
    return <p className="small" style={{ margin: 0 }}><CalendarCheck size={14} aria-hidden="true" className="text-success" /> Every subject is safely above {target}%. <span className="muted">Updated {ago(updated)}.</span></p>;
  }
  const list = [...below, ...atRisk].slice(0, compact ? 3 : 8);
  return (
    <div className="stack stack-xs">
      <ul className="list attendance-alerts">
        {list.map(row => (
          <li key={row.key} className="list-item">
            <div className="list-item-body">
              <span className="list-item-title truncate">{row.name}</span>
              <span className="list-item-meta">
                {row.pct < target
                  ? (row.mustAttend === null ? `Below ${target}%` : `Attend the next ${row.mustAttend} to reach ${target}%`)
                  : `Don't miss the next class`}
              </span>
            </div>
            <span className={`badge ${row.pct < target ? 'badge-warm' : ''}`}>{row.pct < target && <TriangleAlert size={12} aria-hidden="true" />} {row.pct.toFixed(1)}%</span>
          </li>
        ))}
      </ul>
      <p className="tiny muted" style={{ margin: 0 }}>From the portal, {ago(updated)}. Target {target}%.</p>
    </div>
  );
}
