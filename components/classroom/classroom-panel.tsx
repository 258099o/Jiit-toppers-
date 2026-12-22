'use client';

import { leftoverSummary } from '@/lib/classroom/leftover.mjs';
import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, GraduationCap, Link2, Megaphone, Unlink } from 'lucide-react';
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

const dueText = (iso: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(iso));

/** Due Classroom work and recent announcements for the signed-in student. */
export function ClassroomPanel({ notice }: { notice?: string }) {
  const [data, setData] = useState<Data>({ status: 'loading' });
  const [showDone, setShowDone] = useState(false);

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
      {data.status === 'ok' && <button type="button" className="btn btn-ghost btn-sm" onClick={disconnect}><Unlink size={14} aria-hidden="true" /> Disconnect</button>}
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
        const pending = data.work.filter(w => w.state !== 'done');
        const done = data.work.filter(w => w.state === 'done');
        const summary = leftoverSummary(data.work);
        return (
          <div className="stack stack-sm">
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
                {pending.map(w => (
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
            {done.length > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} aria-expanded={showDone} onClick={() => setShowDone(v => !v)}>
                {showDone ? 'Hide' : 'Show'} {done.length} turned in
              </button>
            )}
            {showDone && (
              <ul className="list">
                {done.map(w => <li key={w.id} className="list-item"><div className="list-item-body"><a className="list-item-title" href={w.link} target="_blank" rel="noreferrer">{w.title}</a><div className="list-item-meta">{w.course}</div></div><span className="badge">Turned in</span></li>)}
              </ul>
            )}
            {data.announcements.length > 0 && (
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
