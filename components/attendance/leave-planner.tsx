'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CheckCircle2, CircleHelp, Plane, Sparkles, TriangleAlert } from 'lucide-react';
import { useTimetable } from '@/components/timetable/use-timetable';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { latestSubjects } from '@/lib/attendance/history.mjs';
import { closedDates, leavePlan, MAX_LEAVE_DAYS, suggestLeaves } from '@/lib/attendance/leave-plan.mjs';
import { ACADEMIC_EVENTS, JIIT_HOLIDAYS } from '@/lib/calendar/jiit-calendar.mjs';
import { istYmd } from '@/lib/calendar/festivals.mjs';

const CLOSED = closedDates([...JIIT_HOLIDAYS, ...ACADEMIC_EVENTS.filter(e => e.kind === 'break')]);
const addDays = (ymd: string, days: number) => new Date(Date.parse(`${ymd}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const nice = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * "I'm going home from the 20th to the 27th": every class the student would
 * miss, what it does to each subject, and how many classes in a row bring it
 * back to the target afterwards. Holidays and breaks don't count.
 */
export function LeavePlanner() {
  const [slots] = useTimetable();
  const history = useAttendanceHistory();
  const target = history?.target ?? 75;
  const rows = useMemo(() => latestSubjects(history), [history]);
  const [from, setFrom] = useState(() => addDays(istYmd(), 1));
  const [to, setTo] = useState(() => addDays(istYmd(), 5));
  // The next six teaching days, for a one-tap "can I skip this day?".
  const nextDays = useMemo(() => {
    const out: Array<{ ymd: string; label: string }> = [];
    for (let i = 1; out.length < 6 && i < 14; i += 1) {
      const ymd = addDays(istYmd(), i);
      if (new Date(`${ymd}T00:00:00Z`).getUTCDay() === 0) continue;
      out.push({ ymd, label: i === 1 ? 'Tomorrow' : new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }) });
    }
    return out;
  }, []);
  const plan = useMemo(() => leavePlan(slots, rows, from, to, { target, closed: CLOSED }), [slots, rows, from, to, target]);
  // Worked out ahead: the trips home that cost the fewest classes and keep every subject safe.
  const trips = useMemo(() => (rows.length ? suggestLeaves(slots, rows, addDays(istYmd(), 1), { target, closed: CLOSED }) : []), [slots, rows, target]);

  return (
    <section id="leave" className="card stack" aria-labelledby="leave-title">
      <span id="skip" aria-hidden="true" />
      <h2 id="leave-title" className="h4 row" style={{ margin: 0, gap: 8 }}><Plane size={18} aria-hidden="true" /> Skip a day or plan a leave</h2>
      {trips.length > 0 && (
        <div className="stack stack-sm">
          <p className="small strong row" style={{ margin: 0, gap: 6 }}><Sparkles size={15} aria-hidden="true" /> Best times to go home</p>
          <ul className="list">
            {trips.map(t => (
              <li key={t.from} className="list-item">
                <div className="list-item-body">
                  <span className="list-item-title">{nice(t.from)} to {nice(t.to)}</span>
                  <span className="list-item-meta">{t.days} days away, miss {t.classes} class{t.classes === 1 ? '' : 'es'}{t.restDays > 1 ? ` (${t.restDays} days are Sundays or holidays)` : ''}. Every subject stays at {target}% or above.</span>
                </div>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => { setFrom(t.from); setTo(t.to); }} aria-pressed={from === t.from && to === t.to}>Plan this</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="chip-group" role="group" aria-label="Skip one day">
        <span className="small muted">Skip one day:</span>
        {nextDays.map(d => (
          <button key={d.ymd} type="button" className={`chip${from === d.ymd && to === d.ymd ? ' is-active' : ''}`} aria-pressed={from === d.ymd && to === d.ymd} onClick={() => { setFrom(d.ymd); setTo(d.ymd); }}>{d.label}</button>
        ))}
      </div>
      <div className="leave-dates">
        <label className="field"><span>Away from</span><input className="input" type="date" value={from} onChange={e => e.target.value && setFrom(e.target.value)} /></label>
        <label className="field"><span>Back after</span><input className="input" type="date" value={to} min={from} onChange={e => e.target.value && setTo(e.target.value)} /></label>
      </div>

      {!slots.length ? (
        <p className="small muted" style={{ margin: 0 }}>Add your classes under <Link href="/timetable?tab=edit">Edit classes</Link> first.</p>
      ) : !rows.length ? (
        <p className="small muted" style={{ margin: 0 }}>Open your attendance in <Link href="/portal">My JIIT</Link> once, then come back.</p>
      ) : !plan.ok ? (
        <p className="small" role="alert" style={{ margin: 0 }}>
          {plan.reason === 'END_BEFORE_START' ? 'The return date is before the start date.' : plan.reason === 'TOO_LONG' ? `Pick up to ${MAX_LEAVE_DAYS} days at a time.` : 'Pick both dates.'}
        </p>
      ) : plan.verdict === 'no-classes' ? (
        <p className="small" style={{ margin: 0 }}>No classes between {nice(from)} and {nice(to)}{plan.closedDays.length ? ' (the college is closed on some of those days)' : ''}. Enjoy the break.</p>
      ) : (
        <>
          <p className={`skip-verdict is-${plan.verdict}`} role="status">
            {plan.verdict === 'safe' ? <><CheckCircle2 size={16} aria-hidden="true" /> You&apos;d miss {plan.classes} class{plan.classes === 1 ? '' : 'es'} {plan.teachingDays === 1 ? 'that day' : `over ${plan.teachingDays} days`}, and every subject stays at or above {target}%.</>
              : plan.verdict === 'risky' ? <><TriangleAlert size={16} aria-hidden="true" /> You&apos;d miss {plan.classes} class{plan.classes === 1 ? '' : 'es'} {plan.teachingDays === 1 ? 'that day' : `over ${plan.teachingDays} days`}, and {plan.subjects.filter(s => s.matched && !s.safe).length} subject{plan.subjects.filter(s => s.matched && !s.safe).length === 1 ? '' : 's'} would drop below {target}%.</>
              : <><CircleHelp size={16} aria-hidden="true" /> The subjects we could match stay above {target}%, but some classes couldn&apos;t be matched to your attendance.</>}
          </p>
          <ul className="list">
            {plan.subjects.map(s => (
              <li key={`${s.code}-${s.subject}`} className="list-item">
                <div className="list-item-body">
                  <span className="list-item-title truncate">{s.subject}</span>
                  <span className="list-item-meta">
                    Miss {s.classes} {s.classes === 1 ? 'class' : 'classes'}
                    {s.matched ? ` · ${s.now!.toFixed(1)}% → ${s.after!.toFixed(1)}%` : ' · not found in your attendance'}
                    {s.matched && s.recover ? ` · then attend the next ${s.recover} to get back to ${target}%` : ''}
                  </span>
                </div>
                {s.matched && <span className={`badge${s.safe ? '' : ' badge-warm'}`}>{s.after!.toFixed(1)}%</span>}
              </li>
            ))}
          </ul>
          {plan.closedDays.length > 0 && <p className="tiny muted" style={{ margin: 0 }}>Not counted, the college is closed: {plan.closedDays.map(nice).join(', ')}.</p>}
        </>
      )}
      <p className="tiny muted" style={{ margin: 0 }}>An estimate from your timetable and the attendance you last loaded in My JIIT. Sundays, JIIT holidays and breaks are left out.</p>
    </section>
  );
}
