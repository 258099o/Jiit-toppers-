export type TimelineBlock = { id: string; subject: string; room: string; kind: string; start: number; end: number; left: number; width: number; state: 'done' | 'now' | 'later' };
export type AgendaItem = { kind: 'exam' | 'deadline' | 'task' | 'jiit' | 'off'; title: string; time: string; meta: string; href: string };
export declare function istClock(ms: number): { ymd: string; iso: number; minute: number };
export declare function clock12(minute: number): string;
export declare function dayTimeline(slots: Array<{ id?: string; day: number; start: string; end: string; subject: string; room?: string; kind?: string }>, iso: number, minute: number): {
  blocks: TimelineBlock[]; hours: Array<{ label: string; left: number }>; now: number | null; current: TimelineBlock | null; next: TimelineBlock | null; remaining: number;
};
export declare function buildAgenda(input?: {
  exams?: Array<{ title: string; startsAt: string; venue?: string }>;
  tasks?: Array<{ title: string; dueDate?: string | null; completed?: boolean }>;
  assignments?: Array<{ title: string; due: string | null; course?: string; link?: string; state?: string }>;
  calendar?: Array<{ start: string; end?: string; title: string; kind?: string }>;
  now?: number;
  days?: number;
}): Array<{ ymd: string; label: string; items: AgendaItem[] }>;
