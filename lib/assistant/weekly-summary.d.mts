import type { AttendanceHistory } from '../attendance/history.mjs';
export type WeeklySummary = {
  today: string;
  attendance: null | { pct: number; change: number | null; dropped: Array<{ name: string; pct: number; change: number | null; recover: number | null }>; below: string[]; target: number };
  tasksPast: { due: number; done: number; open: string[] };
  tasksNext: number;
  examsNext: Array<{ title: string; date: string }>;
  classesNext: number;
  /** Teaching days (Monday to Saturday) in the next seven that JIIT is closed. */
  closedNext: number;
  /** Up to three concrete things to do, most urgent first. */
  nextSteps: Array<{ text: string; href: string }>;
  busiest: { day: string; classes: number } | null;
  hasAnything: boolean;
};
export declare function weeklySummary(input?: {
  history?: AttendanceHistory | null;
  tasks?: Array<{ title: string; dueDate?: string; completed?: boolean }>;
  exams?: Array<{ title: string; startsAt: string }>;
  timetable?: Array<{ day: number }>;
  closed?: Set<string>;
  now?: number;
}): WeeklySummary;
export declare function weekAheadLine(summary: WeeklySummary): string;
