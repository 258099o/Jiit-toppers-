'use client';

import { aboutMyData, myDataFacts } from '@/lib/assistant/my-data.mjs';
import { istYmd } from '@/lib/calendar/festivals.mjs';
import { currentJiitRecord } from '@/lib/client/jiit-record';
import { TIMETABLE_KEY } from '@/components/timetable/use-timetable';

const TASKS_KEY = 'jiit-toppers:study-tasks:v1';
const HISTORY_KEY = 'jiit-toppers:attendance-history:v1';

function readJson(key: string): unknown {
  try { return JSON.parse(window.localStorage.getItem(key) ?? 'null'); } catch { return null; }
}

/**
 * The student's own data for a question about it (attendance, exams, marks,
 * results, timetable, tasks), from what this browser holds. Empty when the
 * question isn't about them, so their record only travels when it's needed.
 */
export function myDataFor(question: string): string {
  if (typeof window === 'undefined' || !aboutMyData(question)) return '';
  const timetable = readJson(TIMETABLE_KEY);
  const tasks = readJson(TASKS_KEY);
  return myDataFacts({
    record: currentJiitRecord(),
    timetable: Array.isArray(timetable) ? timetable : [],
    tasks: Array.isArray(tasks) ? tasks : [],
    history: readJson(HISTORY_KEY) as never,
    today: istYmd(),
  });
}
