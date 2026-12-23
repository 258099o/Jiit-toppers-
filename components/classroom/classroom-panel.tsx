'use client';

import Link from 'next/link';
import { leftoverSummary } from '@/lib/classroom/leftover.mjs';
import { classroomIcs, classroomTasks } from '@/lib/classroom/planner.mjs';
import { useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2, ExternalLink, GraduationCap, Link2, ListPlus, Megaphone, Unlink } from 'lucide-react';
import type { ClassroomAnnouncement, ClassroomWork } from '@/lib/server/classroom';

type Data =
  | { status: 'loading' | 'unconfigured' | 'disconnected' | 'expired' | 'error' }
  | { status: 'ok'; courses: { id: string }[]; work: ClassroomWork[]; announcements: ClassroomAnnouncement[] };

const NOTICE: Record<string, string> = {
  connected: 'Google Classroom is connected.',
  denied: 'Google Classroom was not connected: access was declined on Google.',
  failed: 'Google Classroom could not be connected. Try again.',
  unconfigured: 'Google Classroom is not set up on this site yet.',
};

const TASKS_KEY = 'jiit-toppers:study-tasks:v1';
const TASKS_EVENT = 'jiit-toppers:study-tasks-changed';

/** Adds the work still to do to the study plan; returns how many were new. */
function addToStudyPlan(work: ClassroomWork[]): number | null {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(TASKS_KEY) ?? '[]');
    const existing = Array.isArray(raw) ? (raw as { id: string }[]).filter(task => task && typeof task.id === 'string') : [];
    const fresh = classroomTasks(work, existing);
    if (fresh.length) {
      window.localStorage.setItem(TASKS_KEY, JSON.stringify([...existing, ...fresh].slice(-100)));
      window.dispatchEvent(new Event(TASKS_EVENT));
    }
    return fresh.length;
  } catch {
    return null;
  }
}

function downloadCalendar(work: ClassroomWork[]) {
  const url = URL.createObjectURL(new Blob([classroomIcs(work)], { type: 'text/calendar' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'classroom-deadlines.ics' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const dueText = (iso: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(iso));

/**
 * Due Classroom work and recent announcements for the signed-in student.
 * `compact` (the dashboard) shows the first few items and links to /classroom.
 */
export function ClassroomPanel({ notice, compact = false }: { notice?: string; compact?: boolean }) {
  const [data, setData] = useState<Data>({ status: 'loading' });
  const [showDone, setShowDone] = useState(false);
  const [course, setCourse] = useState('');
  const [added, setAdded] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/classroom', { cache: 'no-store' })
      .then(r => r.json().catch(() => ({ status: 'error' })))
      .then((body: Data) => alive && setData(body?.status ? body : { status: 'error' }))
      .catch(() => alive && setData({ status: 'error' }));
    return () => { alive = false; };
  }, []);

  const disconnect = async () => {
    await fetch('/api/classroom/disconnect', { method: 'POST' }).catch(() => undefined);
    setData({ status: 'disconnected' });
  };

  const message = notice ? NOTICE[notice] : undefined;
  const head = (
    <div className="widget-head">
      <h2><span aria-hidden="true" style={{ display: 'inline-flex' }}><GraduationCap size={18} /></span>Google Classroom</h2>
      {data.status === 'ok' && (compact
        ? <Link className="btn btn-ghost btn-sm" href="/classroom">Open Classroom</Link>
        : <button type="button" className="btn btn-ghost btn-sm" onClick={disconnect}><Unlink size={14} aria-hidden="true" /> Disconnect</button>)}
    </div>
  );

  if (data.status === 'unconfigured') {
    return message ? <p className="small muted" role="status">{message}</p> : null;
  }

  return (
    <section id="classroom" className="card stack" aria-label="Google Classroom" style={{ scrollMarginTop: 90 }}>
      {head}
      {message && <p className="small" role="status">{message}</p>}
      {data.status === 'loading' && <p className="small muted" role="status">Checking Classroom…</p>}
      {(data.status === 'disconnected' || data.status === 'expired') && (
        <div className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
          <p className="small muted" style={{ margin: 0, flex: '1 1 260px' }}>
            {data.status === 'expired' ? 'Google asked to confirm access again.' : 'See every assignment due and every class announcement here. Read-only; you can disconnect any time.'}
          </p>
          {/* A full page load: Google's sign-in page cannot open inside a client-side transition. */}
          <a className="btn btn-brand btn-sm" href="/api/classroom/connect"><Link2 size={14} aria-hidden="true" /> {data.status === 'expired' ? 'Reconnect' : 'Connect Classroom'}</a>
        </div>
      )}
      {data.status === 'error' && <p className="small muted" role="status">Classroom could not be reached just now. Refresh in a minute.</p>}
      {data.status === 'ok' && (() => {
        const courseNames = [...new Set(data.work.map(w => w.course))].sort();
        const work = course ? data.work.filter(w => w.course === course) : data.work;
        const pending = work.filter(w => w.state !== 'done');
        const shown = compact ? pending.slice(0, 5) : pending;
        const done = work.filter(w => w.state === 'done');
        const summary = leftoverSummary(work);
        const dated = pending.filter(w => w.due).length;
        return (
          <div className="stack stack-sm">
            {!compact && courseNames.length > 1 && (
              <label className="field field-inline"><span>Class</span>
                <select className="input input-sm" value={course} onChange={event => { setCourse(event.target.value); setAdded(null); }}>
                  <option value="">All {courseNames.length} classes</option>
                  {courseNames.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
            )}
            {pending.length > 0 && (
              <p className="small classroom-summary" role="status">
                <strong>{summary.left} left to do</strong>
                {summary.overdue > 0 && <span className="badge badge-warm">{summary.overdue} overdue</span>}
                {summary.dueSoon > 0 && <span className="badge">{summary.dueSoon} due within 2 days</span>}
              </p>
            )}
            {pending.length === 0 ? (
              <p className="small"><CheckCircle2 size={15} aria-hidden="true" className="text-success" /> All caught up: nothing left to turn in across {data.courses.length} {data.courses.length === 1 ? 'class' : 'classes'}.</p>
            ) : (
              <ul className="list">
                {shown.map(w => (
                  <li key={w.id} className="list-item">
                    <div className="list-item-body">
                      <a className="list-item-title" href={w.link} target="_blank" rel="noreferrer">{w.title} <ExternalLink size={11} aria-hidden="true" /></a>
                      <div className="list-item-meta truncate">{w.course}</div>
                    </div>
                    <span className={`badge ${w.state === 'missing' ? 'badge-warm' : ''}`}>{w.state === 'missing' ? 'Overdue · ' : ''}{w.due ? dueText(w.due) : 'No due date'}</span>
                  </li>
                ))}
              </ul>
            )}
            {compact && pending.length > shown.length && <Link className="small" href="/classroom">See all {pending.length} still to do</Link>}
            {!compact && pending.length > 0 && (
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
                  const count = addToStudyPlan(pending);
                  setAdded(count === null ? 'Your browser blocked saving to the study plan.' : count === 0 ? 'All of these are already in your study plan.' : `Added ${count} to your study plan.`);
                }}><ListPlus size={14} aria-hidden="true" /> Add to study plan</button>
                {dated > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadCalendar(pending)}><CalendarPlus size={14} aria-hidden="true" /> Add {dated} due {dated === 1 ? 'date' : 'dates'} to my calendar</button>}
                {added && <p className="small" role="status" style={{ margin: 0, alignSelf: 'center' }}>{added} <Link href="/exams?tab=planner">Open the study plan</Link></p>}
              </div>
            )}
            {!compact && done.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} aria-expanded={showDone} onClick={() => setShowDone(v => !v)}>
                {showDone ? 'Hide' : 'Show'} {done.length} turned in
              </button>
            )}
            {showDone && (
              <ul className="list">
                {done.map(w => <li key={w.id} className="list-item"><div className="list-item-body"><a className="list-item-title" href={w.link} target="_blank" rel="noreferrer">{w.title}</a><div className="list-item-meta">{w.course}</div></div><span className="badge">Turned in</span></li>)}
              </ul>
            )}
            {!compact && data.announcements.length > 0 && (
              <div className="stack stack-xs">
                <h3 className="small strong" style={{ margin: 0 }}><Megaphone size={14} aria-hidden="true" /> Latest announcements</h3>
                <ul className="list">
                  {data.announcements.map(a => (
                    <li key={a.id} className="list-item">
                      <div className="list-item-body">
                        <a className="list-item-title truncate" href={a.link} target="_blank" rel="noreferrer">{a.text || 'Announcement'}</a>
                        <div className="list-item-meta">{a.course}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
      })()}
    </section>
  );
}
