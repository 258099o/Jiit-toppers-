'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { autoRevisionPlan, dailyBrief, type BriefItem } from '@/lib/assistant/brief.mjs';
import type { TopperAction } from '@/lib/assistant/actions.mjs';
import { ATTENDANCE_HISTORY_KEY } from '@/lib/attendance/history.mjs';
import { istYmd } from '@/lib/calendar/festivals.mjs';
import { currentJiitRecord, useJiitRecord } from '@/lib/client/jiit-record';
import { useAttendanceHistory } from '@/lib/client/attendance-history';
import { TIMETABLE_KEY } from '@/components/timetable/use-timetable';

export const TASKS_KEY = 'jiit-toppers:study-tasks:v1';
export const TASKS_EVENT = 'jiit-toppers:study-tasks-changed';
const TIMETABLE_EVENT = 'jiit-local-storage-change';
const MAX_TASKS = 100;

type Task = { id: string; title: string; dueDate: string; completed: boolean; createdAt: string };

function readJson(key: string): unknown {
  try { return JSON.parse(window.localStorage.getItem(key) ?? 'null'); } catch { return null; }
}

export function readTasks(): Task[] {
  const raw = readJson(TASKS_KEY);
  return Array.isArray(raw) ? (raw as Task[]) : [];
}

/** Adds study tasks, skipping any already on the list. Returns how many were added. */
export function addTasks(items: Array<{ title: string; dueDate: string | null }>): number {
  const existing = readTasks();
  const seen = new Set(existing.map(t => `${t.title.toLowerCase()}|${t.dueDate}`));
  const created = new Date().toISOString();
  const fresh = items
    .filter(t => !seen.has(`${t.title.toLowerCase()}|${t.dueDate ?? ''}`))
    .slice(0, Math.max(0, MAX_TASKS - existing.length))
    .map(t => ({ id: crypto.randomUUID(), title: t.title.slice(0, 120), dueDate: t.dueDate ?? '', completed: false, createdAt: created }));
  if (!fresh.length) return 0;
  try {
    window.localStorage.setItem(TASKS_KEY, JSON.stringify([...existing, ...fresh]));
    window.dispatchEvent(new Event(TASKS_EVENT));
  } catch {
    return 0;
  }
  return fresh.length;
}

/** The revision plan for this student's datesheet, worked out now. */
export function revisionPlanNow() {
  return autoRevisionPlan({ record: currentJiitRecord(), today: istYmd() });
}

function subscribeLocal(callback: () => void) {
  for (const name of [TASKS_EVENT, TIMETABLE_EVENT, 'storage']) window.addEventListener(name, callback);
  return () => { for (const name of [TASKS_EVENT, TIMETABLE_EVENT, 'storage']) window.removeEventListener(name, callback); };
}
const snapshot = () => `${window.localStorage.getItem(TASKS_KEY) ?? ''}|${window.localStorage.getItem(TIMETABLE_KEY) ?? ''}|${window.localStorage.getItem(ATTENDANCE_HISTORY_KEY)?.length ?? 0}`;

type ClassroomWork = { title: string; due: string | null; course: string; state: string };

/** Live Classroom work, when Classroom is connected; quietly empty otherwise. */
function useClassroomWork() {
  const [work, setWork] = useState<ClassroomWork[]>([]);
  useEffect(() => {
    let alive = true;
    fetch('/api/classroom', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then((body: { status?: string; work?: ClassroomWork[] } | null) => {
        if (alive && body?.status === 'ok' && Array.isArray(body.work)) setWork(body.work.filter(w => w.state !== 'done'));
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return work;
}

/** Today's brief, recomputed whenever the record, tasks or timetable change and every minute. */
export function useDailyBrief(): { items: BriefItem[]; ready: boolean; planSize: number } {
  const record = useJiitRecord();
  const history = useAttendanceHistory();
  const local = useSyncExternalStore(subscribeLocal, snapshot, () => '');
  const classroom = useClassroomWork();
  // The clock, read after mount and every minute (never during render).
  const [nowMs, setNowMs] = useState(0);
  useEffect(() => {
    const read = () => setNowMs(Date.now());
    const first = window.setTimeout(read, 0);
    const id = window.setInterval(read, 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(id); };
  }, []);
  if (!nowMs) return { items: [], ready: false, planSize: 0 };
  const today = istYmd(nowMs);
  const now = new Date(nowMs + 5.5 * 3_600_000);
  const timetable = readJson(TIMETABLE_KEY);
  const tasks = readTasks();
  const items = dailyBrief({
    record,
    timetable: Array.isArray(timetable) ? timetable : [],
    tasks,
    history,
    classroom,
    today,
    nowMinutes: now.getUTCHours() * 60 + now.getUTCMinutes(),
    target: history?.target ?? 75,
  });
  const planSize = autoRevisionPlan({ record, today }).length;
  return { items, ready: local !== '', planSize };
}

/** Today's brief as plain lines, for Topper to say when it opens. */
export function briefNow(): BriefItem[] {
  if (typeof window === 'undefined') return [];
  const timetable = readJson(TIMETABLE_KEY);
  const history = readJson(ATTENDANCE_HISTORY_KEY) as { target?: number; days?: unknown } | null;
  const now = new Date(Date.now() + 5.5 * 3_600_000);
  return dailyBrief({
    record: currentJiitRecord(),
    timetable: Array.isArray(timetable) ? timetable : [],
    tasks: readTasks(),
    history,
    today: istYmd(),
    nowMinutes: now.getUTCHours() * 60 + now.getUTCMinutes(),
    target: history?.target ?? 75,
  });
}

const prettyDay = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Carries out something Topper was asked to do. Returns its reply and where to look. */
export function runTopperAction(action: TopperAction, setTarget: (value: number) => boolean): { reply: string; links: Array<{ label: string; href: string }>; navigate?: string } {
  if (action.kind === 'task') {
    const added = addTasks([{ title: action.title, dueDate: action.dueDate }]);
    return {
      reply: added ? `Added “${action.title}” to your study plan${action.dueDate ? `, due ${prettyDay(action.dueDate)}` : ''}.` : `“${action.title}” is already on your list.`,
      links: [{ label: 'See study plan', href: '/exams?tab=study' }],
    };
  }
  if (action.kind === 'plan') {
    const plan = revisionPlanNow();
    if (!plan.length) return { reply: 'I need your datesheet first. Connect My JIIT once and I’ll plan revision from your exam dates, with more time for weaker subjects.', links: [{ label: 'Open My JIIT', href: '/portal' }] };
    const added = addTasks(plan);
    const subjects = [...new Set(plan.map(t => t.subject))];
    return {
      reply: added ? `Done. ${added} revision sessions from ${prettyDay(plan[0].dueDate)} for ${subjects.join(', ')}, with extra time for the weaker ones and a final review the day before each paper.` : 'Your revision plan is already in your study list.',
      links: [{ label: 'See the plan', href: '/exams?tab=study' }],
    };
  }
  if (action.kind === 'target') {
    const ok = setTarget(action.value);
    return { reply: ok ? `Attendance target set to ${action.value}%. Advice on My JIIT now uses it.` : `I’ll use ${action.value}% once your attendance syncs from My JIIT.`, links: [{ label: 'Open My JIIT', href: '/portal' }] };
  }
  return { reply: `Opening ${action.label}.`, links: [], navigate: action.href };
}
