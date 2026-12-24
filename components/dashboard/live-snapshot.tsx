'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ProgressRing, Stat } from '@/components/ui/display';
import { useJiitRecord } from '@/lib/client/jiit-record';

const pct = (attended: number, held: number) => (attended / held) * 100;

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

/** Overall attendance and the subjects below 75%, from the last My JIIT sync; the saved snapshots otherwise. */
export function AttendanceRisk({ fallback, target = 75 }: { fallback: ReactNode; target?: number }) {
  const record = useJiitRecord();
  const subjects = (record?.attendance?.subjects ?? []).filter(s => s.held && s.attended != null);
  if (!subjects.length) return <>{fallback}</>;
  const held = subjects.reduce((n, s) => n + s.held!, 0);
  const attended = subjects.reduce((n, s) => n + s.attended!, 0);
  const overall = pct(attended, held);
  const risky = subjects.map(s => ({ ...s, p: pct(s.attended!, s.held!) })).filter(s => s.p < target).sort((a, b) => a.p - b.p);
  return (
    <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
      <ProgressRing value={overall} size={76} stroke={8} label="Overall attendance"><strong>{Math.round(overall)}%</strong></ProgressRing>
      {risky.length ? (
        <ul className="list" style={{ flex: 1 }}>
          {risky.slice(0, 4).map(s => (
            <li key={s.subjectId || s.code || s.name} className="list-item">
              <div className="list-item-body"><div className="list-item-title truncate">{s.name}</div><div className="list-item-meta">{s.attended}/{s.held} classes</div></div>
              <span className="badge badge-warm">{s.p.toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      ) : <p className="small" style={{ flex: 1 }}><strong className="text-success">All subjects on track.</strong> <span className="muted">Every subject is at {target}% or above.</span></p>}
    </div>
  );
}
