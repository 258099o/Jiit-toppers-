'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CalendarX2, CheckCircle2, CircleHelp, TriangleAlert } from 'lucide-react';
import { useTimetable } from '@/components/timetable/use-timetable';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { latestSubjects } from '@/lib/attendance/history.mjs';
import { skipDay } from '@/lib/attendance/skip-day.mjs';

const DAYS = [
  { day: 1, label: 'Mon' }, { day: 2, label: 'Tue' }, { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' }, { day: 5, label: 'Fri' }, { day: 6, label: 'Sat' },
];
const FULL = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** The next teaching day in India: tomorrow, skipping Sunday. */
function nextDay() {
  const ist = new Date(Date.now() + 5.5 * 3600e3);
  const d = ((ist.getUTCDay() + 1) % 7) || 7; // tomorrow, ISO weekday
  return d === 7 ? 1 : d;
}

/**
 * "Can I skip a day?": what missing every class on one weekday would do to
 * each subject's attendance, from the student's own timetable and the last
 * attendance they loaded from the portal.
 */
export function SkipDayCard() {
  const [slots] = useTimetable();
  const history = useAttendanceHistory();
  const [day, setDay] = useState(nextDay);
  const target = history?.target ?? 75;
  const rows = useMemo(() => latestSubjects(history), [history]);
  const daySlots = useMemo(() => slots.filter(s => s.day === day), [slots, day]);
  const result = useMemo(() => skipDay(daySlots, rows, target), [daySlots, rows, target]);

  return (
    <section id="skip" className="card stack" aria-labelledby="skip-title">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <h2 id="skip-title" className="h4 row" style={{ margin: 0, gap: 8 }}><CalendarX2 size={18} aria-hidden="true" /> Can I skip a day?</h2>
        <div className="seg" role="radiogroup" aria-label="Day to skip">
          {DAYS.map(item => (
            <button key={item.day} type="button" role="radio" aria-checked={day === item.day} className={`seg-item${day === item.day ? ' is-active' : ''}`} onClick={() => setDay(item.day)}>{item.label}</button>
          ))}
        </div>
      </div>

      {!slots.length ? (
        <p className="small muted" style={{ margin: 0 }}>Add your classes under <Link href="/timetable?tab=edit">Edit classes</Link> first.</p>
      ) : !rows.length ? (
        <p className="small muted" style={{ margin: 0 }}>Open your attendance in <Link href="/portal">My JIIT</Link> once, then come back.</p>
      ) : result.verdict === 'no-classes' ? (
        <p className="small" style={{ margin: 0 }}>No classes on {FULL[day]} in your timetable.</p>
      ) : (
        <>
          <p className={`skip-verdict is-${result.verdict}`} role="status">
            {result.verdict === 'safe' ? <><CheckCircle2 size={16} aria-hidden="true" /> Skipping {FULL[day]} keeps every subject at or above {target}%.</>
              : result.verdict === 'risky' ? <><TriangleAlert size={16} aria-hidden="true" /> Skipping {FULL[day]} would take {result.subjects.filter(s => s.matched && !s.safe).length === 1 ? 'a subject' : 'some subjects'} below {target}%.</>
              : <><CircleHelp size={16} aria-hidden="true" /> The subjects we could match stay above {target}%, but some classes couldn&apos;t be matched to your attendance.</>}
          </p>
          <ul className="list">
            {result.subjects.map(s => (
              <li key={`${s.code}-${s.subject}`} className="list-item">
                <div className="list-item-body">
                  <span className="list-item-title truncate">{s.subject}</span>
                  <span className="list-item-meta">{s.classes} {s.classes === 1 ? 'class' : 'classes'}{s.matched ? ` · now ${s.now!.toFixed(1)}%` : ' · not found in your attendance'}</span>
                </div>
                {s.matched && <span className={`badge${s.safe ? '' : ' badge-warm'}`}>{s.after!.toFixed(1)}% after</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="tiny muted" style={{ margin: 0 }}>An estimate: each class in your timetable counts once, and it assumes the portal adds no other classes before then. Your target ({target}%) comes from My JIIT.</p>
    </section>
  );
}
