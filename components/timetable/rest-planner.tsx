'use client';

import { BedDouble, Moon, Sunrise } from 'lucide-react';
import { useMemo, useState } from 'react';
import { bedtimesFor, firstClassStart, wakeTimesFrom } from '@/lib/sleep/plan.mjs';
import { DAYS, isoDay } from '@/lib/timetable/timetable.mjs';
import { format12, useNow, useTimetable } from './use-timetable';

const READY = [30, 45, 60, 75];

/** Bedtimes that let you wake at the end of a sleep cycle before your first class. */
export function RestPlanner() {
  const [slots] = useTimetable();
  const now = useNow();
  const [ready, setReady] = useState(45);

  const plan = useMemo(() => {
    if (!now) return null;
    // Next day with a class, starting tomorrow.
    for (let offset = 1; offset <= 7; offset += 1) {
      const date = new Date(now);
      date.setDate(date.getDate() + offset);
      const day = isoDay(date);
      const start = firstClassStart(slots, day);
      if (start !== null) return { offset, day, start, ...bedtimesFor(start, { readyMinutes: ready }) };
    }
    return null;
  }, [slots, now, ready]);

  const sleepNow = now ? wakeTimesFrom(now.getHours() * 60 + now.getMinutes()) : [];
  const dayLabel = plan ? (plan.offset === 1 ? 'tomorrow' : DAYS[plan.day - 1]) : '';

  return (
    <section className="card stack rest-planner" aria-labelledby="rest-title">
      <h2 id="rest-title" className="h3"><BedDouble size={18} aria-hidden="true" /> Sleep before class</h2>
      {plan ? (
        <>
          <p className="small" style={{ margin: 0 }}>
            First class {dayLabel} at <strong>{format12(`${String(Math.floor(plan.start / 60)).padStart(2, '0')}:${String(plan.start % 60).padStart(2, '0')}`)}</strong>, so wake at <strong>{format12(plan.wake)}</strong>.
          </p>
          <label className="field field-inline">
            <span>Time to get ready and reach class</span>
            <select className="input input-sm" value={ready} onChange={event => setReady(Number(event.target.value))}>
              {READY.map(m => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <ul className="rest-options">
            {plan.options.map(option => (
              <li key={option.cycles} data-best={option.cycles === 5 || undefined}>
                <Moon size={15} aria-hidden="true" />
                <span>Sleep by <strong>{format12(option.bedtime)}</strong></span>
                <span className="small muted">{option.hours} h, {option.cycles} cycles</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="small muted" style={{ margin: 0 }}>Add your classes above and this shows when to sleep before your first class.</p>
      )}
      {sleepNow.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <h3 className="small" style={{ margin: 0 }}><Sunrise size={14} aria-hidden="true" /> Going to bed now? Set an alarm for</h3>
          <p className="rest-now">{sleepNow.map(option => <span key={option.cycles}><strong>{format12(option.wake)}</strong> <span className="tiny muted">{option.hours} h</span></span>)}</p>
        </div>
      )}
      <p className="tiny muted" style={{ margin: 0 }}>Sleep comes in cycles of about 90 minutes, and it takes around 15 minutes to fall asleep. Waking between cycles usually feels easier.</p>
    </section>
  );
}
