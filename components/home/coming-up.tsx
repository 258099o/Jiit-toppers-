'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useNow } from '@/components/timetable/use-timetable';
import { PLANNER_KEY } from '@/lib/client/exam-planner';
import { TASKS_KEY } from '@/lib/client/automation';
import { calendarEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { buildAgenda, type AgendaItem } from '@/lib/home/agenda.mjs';

type Exam = { title: string; startsAt: string; venue?: string };
type Task = { title: string; dueDate?: string | null; completed?: boolean };
type Work = { title: string; due: string | null; course?: string; link?: string; state?: string };
const isList = (v: unknown): v is never[] => Array.isArray(v);
const EMPTY: never[] = [];
const KIND: Record<AgendaItem['kind'], string> = { exam: 'Exam', deadline: 'Assignment', task: 'Task', jiit: 'JIIT', off: 'Holiday' };

/** The next few dated things this week: exams, Classroom deadlines, study tasks and JIIT dates. */
export function ComingUp({ limit = 4 }: { limit?: number }) {
  const [exams] = useLocalStorageState<Exam[]>(PLANNER_KEY, EMPTY, isList);
  const [tasks] = useLocalStorageState<Task[]>(TASKS_KEY, EMPTY, isList);
  const [work, setWork] = useState<Work[]>([]);
  const now = useNow();
  const hour = now ? Math.floor(now.getTime() / 3_600_000) : 0;

  useEffect(() => {
    let live = true;
    fetch('/api/classroom', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then((body: { status?: string; work?: Work[] } | null) => {
      if (live && body?.status === 'ok' && Array.isArray(body.work)) setWork(body.work);
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  const groups = useMemo(() => (hour ? buildAgenda({ exams, tasks, assignments: work, calendar: calendarEntries(), now: hour * 3_600_000 }) : []), [exams, tasks, work, hour]);

  const items = groups.flatMap(g => g.items.map(item => ({ ...item, day: g.label }))).slice(0, limit);
  return (
    <section className="home-card up-next" aria-labelledby="up-next-title">
      <h2 id="up-next-title" className="small muted up-next-head">Coming up</h2>
      {!now ? null : items.length ? (
        <ul className="up-next-list">
          {items.map((item, i) => (
            <li key={`${item.kind}-${item.title}-${i}`}>
              <Link href={item.href} className={`up-next-item kind-${item.kind}`}>
                <span className="up-next-day">{item.day}</span>
                <span className="up-next-title">{item.title}</span>
                <span className="up-next-meta">{KIND[item.kind]}{item.time ? `, ${item.time}` : ''}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted" style={{ margin: 0 }}>Nothing dated this week. Exams, deadlines and JIIT dates show up here.</p>
      )}
    </section>
  );
}
