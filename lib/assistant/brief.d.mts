export type BriefItem = { id: string; tone: 'urgent' | 'warn' | 'info' | 'good'; text: string; href: string };
export declare function upcomingExams(record: unknown, today: string): Array<{ name: string; code: string; date: string; start: string | null; room: string | null; seat: string | null; event: string }>;
export declare function autoRevisionPlan(input: { record: unknown; today: string; horizon?: number; perDay?: number }): Array<{ title: string; dueDate: string; subject: string }>;
export declare function dailyBrief(input: {
  record?: unknown;
  timetable?: Array<{ day: number; start: string; end: string; subject: string; room?: string | null }>;
  tasks?: Array<{ title: string; dueDate?: string | null; completed: boolean }>;
  history?: unknown;
  classroom?: Array<{ title: string; due?: string | null; course?: string | null }>;
  today: string;
  nowMinutes?: number;
  target?: number;
}): BriefItem[];
