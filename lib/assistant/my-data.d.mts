import type { JiitRecord } from '@/lib/client/jiit-record';
export declare function aboutMyData(question: string): boolean;
export declare function myDataFacts(input: {
  history?: unknown;
  record?: JiitRecord | null;
  timetable?: Array<{ day: number; start: string; end: string; subject: string; kind: string; room?: string }>;
  tasks?: Array<{ title: string; dueDate: string; completed: boolean }>;
  today: string;
  target?: number;
}): string;
