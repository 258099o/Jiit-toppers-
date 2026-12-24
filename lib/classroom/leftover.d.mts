export type WorkState = 'missing' | 'open' | 'done';
export type LeftoverWork = { id: string; course: string; title: string; due: string | null; link: string; type: string; state: WorkState };
export declare function dueOf(item: { dueDate?: { year: number; month: number; day: number }; dueTime?: { hours?: number; minutes?: number } } | null | undefined): string | null;
export declare function classifyWork(
  course: string,
  courseWork: Array<{ id: string; title: string; dueDate?: { year: number; month: number; day: number }; dueTime?: { hours?: number; minutes?: number }; alternateLink: string; workType?: string; creationTime?: string }> | undefined,
  submissions: Array<{ courseWorkId: string; state?: string }> | undefined,
  now?: number,
): LeftoverWork[];
export declare function sortWork<T extends LeftoverWork>(items: T[]): T[];
export declare function leftoverSummary(items: LeftoverWork[], now?: number): { left: number; overdue: number; dueSoon: number; done: number };
