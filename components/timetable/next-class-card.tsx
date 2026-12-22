'use client';

import Link from 'next/link';
import { Clock3, MapPin } from 'lucide-react';
import { DAYS, nowAndNext } from '@/lib/timetable/timetable.mjs';
import { KIND_LABEL, format12, formatIn, useNow, useTimetable } from './use-timetable';

/** "In class now" and "next class" from the timetable saved in this browser. */
export function NextClassCard({ compact = false }: { compact?: boolean }) {
  const [slots] = useTimetable();
  const now = useNow();

  if (!now) return <div className="card tt-next" aria-busy="true"><div className="skeleton" style={{ height: 64 }} /></div>;

  if (slots.length === 0) {
    return (
      <div className="card tt-next">
        <div className="tt-next-icon" aria-hidden="true"><Clock3 size={20} /></div>
        <div className="tt-next-body">
          <p className="tt-next-kicker">Your timetable</p>
          <p className="tt-next-title">Add your classes once to see what&rsquo;s on now and next.</p>
        </div>
        <Link href="/timetable?tab=edit" className="btn btn-primary btn-sm">Add classes</Link>
      </div>
    );
  }

  const { current, next } = nowAndNext(slots, now);
  // Later today: a countdown. Another day: name the day, which reads better than "in 6 days".
  const when = !next ? '' : next.dayOffset === 0 ? formatIn(next.inMinutes) : next.dayOffset === 1 ? 'tomorrow' : `on ${DAYS[next.slot.day - 1]}`;
  return (
    <div className={`card tt-next${current ? ' is-live' : ''}`} aria-live="polite">
      <div className="tt-next-icon" aria-hidden="true"><Clock3 size={20} /></div>
      <div className="tt-next-body">
        {current ? (
          <>
            <p className="tt-next-kicker">In class now · until {format12(current.end)}</p>
            <p className="tt-next-title">{current.subject} <span className="tt-kind">{KIND_LABEL[current.kind]}</span></p>
            {current.room && <p className="tt-next-meta"><MapPin size={13} aria-hidden="true" /> {current.room}</p>}
          </>
        ) : next ? (
          <>
            <p className="tt-next-kicker">Next class · {when}</p>
            <p className="tt-next-title">{next.slot.subject} <span className="tt-kind">{KIND_LABEL[next.slot.kind]}</span></p>
            <p className="tt-next-meta">{format12(next.slot.start)}{next.slot.room && <> · <MapPin size={13} aria-hidden="true" /> {next.slot.room}</>}</p>
          </>
        ) : null}
        {current && next && !compact && <p className="tt-next-meta">Then {next.slot.subject} {when}{next.dayOffset > 0 ? ` at ${format12(next.slot.start)}` : ''}</p>}
      </div>
      <Link href="/timetable" className="btn btn-secondary btn-sm">Timetable</Link>
    </div>
  );
}
