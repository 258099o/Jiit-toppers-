'use client';

import Link from 'next/link';
import { Clock3, MapPin, UserRound } from 'lucide-react';
import { getNextClassAdvice } from '@/lib/academics/next-class-advice.mjs';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { DAYS, nowAndNext } from '@/lib/timetable/timetable.mjs';
import { KIND_LABEL, format12, formatIn, useComingClasses, useNow, useTimetable } from './use-timetable';

/** When, where and with whom; only what the timetable says. */
function Where({ time, room, teacher }: { time?: string; room: string; teacher: string }) {
  if (!time && !room && !teacher) return null;
  return <p className="tt-next-meta">{time}{room && <>{time && ' · '}<MapPin size={13} aria-hidden="true" /> {room}</>}{teacher && <>{(time || room) && ' · '}<UserRound size={13} aria-hidden="true" /> {teacher}</>}</p>;
}

/** "In class now" and "next class" from the timetable saved in this browser. */
export function NextClassCard({ compact = false }: { compact?: boolean }) {
  const [slots] = useTimetable();
  const history = useAttendanceHistory();
  const now = useNow();
  const coming = useComingClasses(now);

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

  const { current, next } = nowAndNext(coming, now);
  const focusSubject = current?.subject ?? next?.slot.subject ?? '';
  const latestDayKey = history?.days ? Object.keys(history.days).sort().at(-1) : undefined;
  const attendanceSubjects = latestDayKey && history?.days[latestDayKey]
    ? Object.values(history.days[latestDayKey]).map(([held, attended, name]) => ({ held, attended, name }))
    : [];
  const advice = focusSubject ? getNextClassAdvice({ subject: focusSubject, subjects: attendanceSubjects, target: history?.target ?? 75 }) : null;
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
            <Where room={current.room} teacher={current.teacher} />
          </>
        ) : next ? (
          <>
            <p className="tt-next-kicker">Next class · {when}</p>
            <p className="tt-next-title">{next.slot.subject} <span className="tt-kind">{KIND_LABEL[next.slot.kind]}</span></p>
            <Where time={format12(next.slot.start)} room={next.slot.room} teacher={next.slot.teacher} />
          </>
        ) : null}
        {current && next && !compact && <p className="tt-next-meta">Then {next.slot.subject} {when}{next.dayOffset > 0 ? ` at ${format12(next.slot.start)}` : ''}</p>}
        {advice && (
          <p className={advice.status === 'must_attend' ? 'badge-urgent' : 'tt-next-meta'} style={{ marginTop: 6 }}>
            {advice.label}
          </p>
        )}
      </div>
      <Link href="/timetable" className="btn btn-secondary btn-sm">Timetable</Link>
    </div>
  );
}
