'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { CalendarRange, TrendingDown, TrendingUp } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useTimetable, useNow } from '@/components/timetable/use-timetable';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { TASKS_KEY } from '@/lib/client/automation';
import { PLANNER_KEY } from '@/lib/client/exam-planner';
import { closedDates } from '@/lib/attendance/leave-plan.mjs';
import { ACADEMIC_EVENTS, JIIT_HOLIDAYS } from '@/lib/calendar/jiit-calendar.mjs';
import { weeklySummary } from '@/lib/assistant/weekly-summary.mjs';

type Task = { title: string; dueDate?: string; completed?: boolean };
type Exam = { title: string; startsAt: string };
const isList = <T,>(v: unknown): v is T[] => Array.isArray(v);
const CLOSED = closedDates([...JIIT_HOLIDAYS, ...ACADEMIC_EVENTS.filter(e => e.kind === 'break')]);
const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
const signed = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}`;

/**
 * "Your week": the last seven days (attendance and its change, study tasks
 * due and done) and the next seven (classes, exams, tasks), from this
 * device's own data. Topper sends it as a notification on Sunday evening
 * when reminders are on.
 */
export function WeeklySummaryCard() {
  const [timetable] = useTimetable();
  const history = useAttendanceHistory();
  const [tasks] = useLocalStorageState<Task[]>(TASKS_KEY, [], isList<Task>);
  const [exams] = useLocalStorageState<Exam[]>(PLANNER_KEY, [], isList<Exam>);
  const now = useNow();
  // Recomputed once an hour, not on every 30-second tick.
  const hour = now ? Math.floor(now.getTime() / 3_600_000) : null;
  const s = useMemo(() => (hour === null ? null : weeklySummary({ history, tasks, exams, timetable, closed: CLOSED, now: hour * 3_600_000 })), [history, tasks, exams, timetable, hour]);
  if (!s?.hasAnything) return null;

  return (
    <section id="week" className="card stack stack-sm" aria-labelledby="week-title">
      <h2 id="week-title" className="h5 row" style={{ margin: 0, gap: 8 }}><CalendarRange size={18} aria-hidden="true" /> Your week</h2>
      <div className="week-grid inline-icons">
        <div className="stack stack-sm">
          <p className="tiny muted strong" style={{ margin: 0 }}>Last seven days</p>
          {s.attendance ? (
            <p className="small" style={{ margin: 0 }}>
              Attendance {s.attendance.pct.toFixed(1)}%
              {s.attendance.change !== null && s.attendance.change !== 0 && (
                <span className={s.attendance.change > 0 ? 'text-success' : ''}> ({s.attendance.change > 0 ? <TrendingUp size={13} aria-hidden="true" /> : <TrendingDown size={13} aria-hidden="true" />} {signed(s.attendance.change)} points)</span>
              )}
              {s.attendance.dropped.length > 0 && <>. Down in {s.attendance.dropped.slice(0, 3).map(d => d.name).join(', ')}</>}.
            </p>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>Open attendance in <Link href="/portal">My JIIT</Link> to track it week to week.</p>
          )}
          {s.attendance && s.attendance.below.length > 0 && (
            <p className="small" style={{ margin: 0 }}>Below {s.attendance.target}%: {s.attendance.below.join(', ')}. <Link href="/timetable#leave">See what a day off would cost</Link></p>
          )}
          {s.tasksPast.due > 0 && (
            <p className="small" style={{ margin: 0 }}>
              {s.tasksPast.done} of {s.tasksPast.due} study task{s.tasksPast.due === 1 ? '' : 's'} done
              {s.tasksPast.open.length > 0 && <>; still open: {s.tasksPast.open.slice(0, 2).join(', ')}{s.tasksPast.open.length > 2 ? ` and ${s.tasksPast.open.length - 2} more` : ''}</>}.
            </p>
          )}
        </div>
        <div className="stack stack-sm">
          <p className="tiny muted strong" style={{ margin: 0 }}>Next seven days</p>
          <p className="small" style={{ margin: 0 }}>
            {s.classesNext ? `${s.classesNext} classes` : !timetable.length ? 'No classes in your timetable' : s.closedNext ? 'No classes: JIIT is closed for holidays or a break' : 'No classes'}
            {s.busiest && s.busiest.classes > 1 ? `, busiest on ${day(s.busiest.day)} (${s.busiest.classes})` : ''}.
          </p>
          {s.examsNext.length > 0 && (
            <p className="small" style={{ margin: 0 }}>Exams: {s.examsNext.map(e => `${e.title} on ${day(e.date)}`).join('; ')}. <Link href="/exams?tab=study">Revise</Link></p>
          )}
          {s.tasksNext > 0 && <p className="small" style={{ margin: 0 }}>{s.tasksNext} study task{s.tasksNext === 1 ? '' : 's'} due. <Link href="/exams?tab=study">See tasks</Link></p>}
        </div>
      </div>
      {s.nextSteps.length > 0 && (
        <div className="stack stack-sm">
          <p className="tiny muted strong" style={{ margin: 0 }}>Do this next</p>
          <ul className="brief-list">
            {s.nextSteps.map(step => <li key={step.text} data-tone="info"><Link href={step.href}>{step.text}</Link></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
