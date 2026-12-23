export type Reminder = { id: string; title: string; body: string; href: string };
export declare function dueReminders(input: {
  timetable?: Array<{ id?: string; day: number; start: string; subject: string; room?: string; kind?: string }>;
  exams?: Array<{ id?: string; title: string; startsAt: string; venue?: string }>;
  tasks?: Array<{ title: string; dueDate?: string | null; completed?: boolean }>;
  assignments?: Array<{ id?: string; title: string; due: string | null; course?: string; link?: string; state?: string }>;
  calendar?: Array<{ start: string; title: string; kind?: string }>;
  closed?: Set<string> | string[];
  short?: string[];
  flashcardsDue?: number;
  now?: number;
  sent?: Record<string, unknown>;
}): Reminder[];
