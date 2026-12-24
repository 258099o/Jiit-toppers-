'use client';

import { useMemo } from 'react';
import { Sunrise } from 'lucide-react';
import { useTimetable } from '@/components/timetable/use-timetable';
import { ACADEMIC_EVENTS, JIIT_HOLIDAYS } from '@/lib/calendar/jiit-calendar.mjs';
import { longWeekends } from '@/lib/calendar/long-weekends.mjs';

const fmt = (ymd: string, withDay = true) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short', ...(withDay ? { weekday: 'short' } : {}) });

/**
 * Long weekends from the official holiday list. Saturdays count as days off
 * unless the student's own timetable has Saturday classes.
 */
export function LongWeekends({ today }: { today: string }) {
  const [slots] = useTimetable();
  const saturdayClasses = slots.some(slot => slot.day === 6);
  const list = useMemo(() => longWeekends(JIIT_HOLIDAYS, today, { saturdayOff: !saturdayClasses, breaks: ACADEMIC_EVENTS.filter(e => e.kind === 'break') }).slice(0, 6), [today, saturdayClasses]);
  return (
    <section className="card stack" aria-labelledby="cal-long">
      <h2 id="cal-long" className="h4 row"><Sunrise size={18} aria-hidden="true" /> Long weekends</h2>
      {list.length === 0 ? <p className="small muted">No more long weekends on this year&apos;s holiday list.</p> : (
        <ul className="list">
          {list.map(w => (
            <li key={`${w.start}-${w.end}`} className="list-item">
              <span className="countdown-chip" aria-label={`${w.days} days off`}><strong>{w.days}</strong><span className="tiny">days</span></span>
              <span className="list-item-body">
                <span className="list-item-title">{fmt(w.start)} to {fmt(w.end)}</span>
                <span className="list-item-meta">
                  {w.holidays.join(', ')}
                  {w.bridge && <> · take {fmt(w.bridge)} off</>}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="tiny muted" style={{ margin: 0 }}>
        {saturdayClasses ? 'Your timetable has Saturday classes, so Saturdays are counted as working days.' : 'Saturdays count as off. Add Saturday classes to your timetable and this updates.'}
        {' '}Check attendance before taking a bridge day.
      </p>
    </section>
  );
}
