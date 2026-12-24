'use client';

import { useMemo } from 'react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { PLANNER_KEY } from '@/lib/client/exam-planner';
import { upcomingEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { istClock } from '@/lib/home/agenda.mjs';

type Exam = { title: string; startsAt: string };
const isList = (v: unknown): v is Exam[] => Array.isArray(v);
const EMPTY: Exam[] = [];

/** What is next and matters most: your next exam, else the next JIIT holiday or exam period. */
export function useNextCountdown(now: Date | null) {
  const [exams] = useLocalStorageState<Exam[]>(PLANNER_KEY, EMPTY, isList);
  return useMemo(() => {
    if (!now) return null;
    const t = now.getTime();
    const exam = exams.map(e => ({ ...e, ms: Date.parse(e.startsAt) })).filter(e => Number.isFinite(e.ms) && e.ms > t).sort((a, b) => a.ms - b.ms)[0];
    const target = exam
      ? { label: String(exam.title).split(' · ')[0], ms: exam.ms, kind: 'exam' as const }
      : (() => {
        const { ymd } = istClock(t);
        const next = upcomingEntries(ymd, 12).find(e => e.start > ymd && (e.kind === 'holiday' || e.kind === 'break' || e.kind === 'exam'));
        return next ? { label: next.title, ms: Date.parse(`${next.start}T00:00:00+05:30`), kind: next.kind === 'exam' ? ('exam' as const) : ('holiday' as const) } : null;
      })();
    if (!target) return null;
    const left = Math.max(0, target.ms - t);
    return { ...target, days: Math.floor(left / 86_400_000), hours: Math.floor((left % 86_400_000) / 3_600_000) };
  }, [exams, now]);
}
