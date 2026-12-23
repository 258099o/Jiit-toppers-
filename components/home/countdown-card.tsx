'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useNow } from '@/components/timetable/use-timetable';
import { PLANNER_KEY } from '@/lib/client/exam-planner';
import { upcomingEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { istClock } from '@/lib/home/agenda.mjs';

type Exam = { title: string; startsAt: string };
const isList = (v: unknown): v is Exam[] => Array.isArray(v);
const EMPTY: Exam[] = [];

/** A big countdown to whatever is next and matters most: your next exam, else the next JIIT holiday or exam period. */
export function CountdownCard() {
  const [exams] = useLocalStorageState<Exam[]>(PLANNER_KEY, EMPTY, isList);
  const now = useNow();
  const target = useMemo(() => {
    if (!now) return null;
    const t = now.getTime();
    const exam = exams.map(e => ({ ...e, ms: Date.parse(e.startsAt) })).filter(e => Number.isFinite(e.ms) && e.ms > t).sort((a, b) => a.ms - b.ms)[0];
    if (exam) return { label: String(exam.title).split(' · ')[0], ms: exam.ms, href: '/exams?tab=study', note: 'Your next exam' };
    const { ymd } = istClock(t);
    const next = upcomingEntries(ymd, 12).find(e => e.start > ymd && (e.kind === 'holiday' || e.kind === 'break' || e.kind === 'exam'));
    return next ? { label: next.title, ms: Date.parse(`${next.start}T00:00:00+05:30`), href: '/calendar', note: next.kind === 'exam' ? 'Exams on the JIIT calendar' : 'Next holiday' } : null;
  }, [exams, now]);
  if (!now || !target) return null;
  const left = Math.max(0, target.ms - now.getTime());
  const days = Math.floor(left / 86_400_000);
  const hours = Math.floor((left % 86_400_000) / 3_600_000);
  return (
    <Link href={target.href} className="home-card countdown">
      <span className="small muted">{target.note}</span>
      <strong className="countdown-title">{target.label}</strong>
      <span className="countdown-num">
        <span><b>{days}</b> day{days === 1 ? '' : 's'}</span>
        <span><b>{hours}</b> hr{hours === 1 ? '' : 's'}</span>
      </span>
    </Link>
  );
}
