'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { CalendarClock, CheckCircle2, ListTodo } from 'lucide-react';

/** Reads the on-device planners (exams and study tasks) without copying them to the server. */
function useLocalJson<T>(key: string, event: string, guard: (value: unknown) => value is T): T[] {
  const snapshot = useSyncExternalStore(
    callback => {
      const handler = () => callback();
      window.addEventListener('storage', handler);
      window.addEventListener(event, handler);
      return () => {
        window.removeEventListener('storage', handler);
        window.removeEventListener(event, handler);
      };
    },
    () => {
      try {
        return window.localStorage.getItem(key) ?? '[]';
      } catch {
        return '[]';
      }
    },
    () => '[]',
  );
  try {
    const parsed: unknown = JSON.parse(snapshot);
    return Array.isArray(parsed) ? parsed.filter(guard) : [];
  } catch {
    return [];
  }
}

export type LocalExam = { id: string; title: string; subjectCode: string; startsAt: string; venue?: string };
type LocalTask = { id: string; title: string; dueDate: string; completed: boolean };

const isExam = (value: unknown): value is LocalExam => {
  const v = value as Record<string, unknown>;
  return !!v && typeof v.id === 'string' && typeof v.title === 'string' && typeof v.startsAt === 'string' && !Number.isNaN(new Date(v.startsAt).getTime());
};
const isTask = (value: unknown): value is LocalTask => {
  const v = value as Record<string, unknown>;
  return !!v && typeof v.id === 'string' && typeof v.title === 'string' && typeof v.dueDate === 'string' && typeof v.completed === 'boolean';
};

function daysUntil(date: Date) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}

/** The student's own upcoming exams from the on-device planner, soonest first. */
export function useUpcomingExams() {
  return upcomingExams(useLocalJson('jiit-toppers:exam-events:v1', 'jiit-toppers:exam-events-changed', isExam));
}

/** Previous papers and notes for an exam, from the study vault search. */
export const papersHref = (exam: { subjectCode?: string; title: string }) => `/vault?tab=browse&q=${encodeURIComponent((exam.subjectCode || exam.title).slice(0, 80))}`;

function upcomingExams(exams: LocalExam[]) {
  const cutoff = Date.now() - 3 * 3_600_000;
  return exams
    .filter(exam => new Date(exam.startsAt).getTime() >= cutoff)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 4);
}

export function LocalExamsWidget() {
  const exams = upcomingExams(useLocalJson('jiit-toppers:exam-events:v1', 'jiit-toppers:exam-events-changed', isExam));

  if (!exams.length) {
    return (
      <div className="stack stack-sm">
        <p className="muted small">No upcoming exams in your planner.</p>
        <Link href="/exams" className="btn btn-soft btn-sm" style={{ justifySelf: 'start' }}><CalendarClock size={15} aria-hidden="true" /> Add exam dates</Link>
      </div>
    );
  }
  return (
    <ul className="list">
      {exams.map(exam => {
        const days = daysUntil(new Date(exam.startsAt));
        return (
          <li key={exam.id} className="list-item">
            <span className={`countdown-chip ${days <= 3 ? 'is-urgent' : ''}`}>{days <= 0 ? 'Today' : `${days}d`}</span>
            <div className="list-item-body">
              <div className="list-item-title truncate">{exam.title}</div>
              <div className="list-item-meta">{exam.subjectCode ? `${exam.subjectCode} · ` : ''}{new Date(exam.startsAt).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</div>
            </div>
            <Link href={papersHref(exam)} className="small" aria-label={`Papers and notes for ${exam.title}`}>Papers</Link>
          </li>
        );
      })}
    </ul>
  );
}

export function LocalTasksWidget() {
  const tasks = useLocalJson('jiit-toppers:study-tasks:v1', 'jiit-toppers:study-tasks-changed', isTask);
  const pending = tasks.filter(task => !task.completed).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const done = tasks.length - pending.length;

  if (!tasks.length) {
    return (
      <div className="stack stack-sm">
        <p className="muted small">Plan revision tasks and tick them off as you go.</p>
        <Link href="/exams?tab=planner" className="btn btn-soft btn-sm" style={{ justifySelf: 'start' }}><ListTodo size={15} aria-hidden="true" /> Create a study plan</Link>
      </div>
    );
  }
  return (
    <div className="stack stack-sm">
      <div className="row"><CheckCircle2 size={16} className="text-success" aria-hidden="true" /><span className="small"><strong>{done}</strong> of {tasks.length} tasks done</span></div>
      <div className="progress" role="img" aria-label={`${done} of ${tasks.length} tasks done`}><span className="progress-fill is-success" style={{ width: `${(done / tasks.length) * 100}%` }} /></div>
      <ul className="list">
        {pending.slice(0, 4).map(task => (
          <li key={task.id} className="list-item">
            <div className="list-item-body">
              <div className="list-item-title truncate">{task.title}</div>
              <div className="list-item-meta">{task.dueDate ? `Due ${new Date(task.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : 'No due date'}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
