import type { LeftoverWork } from './leftover.mjs';

export type ClassroomStudyTask = { id: string; title: string; dueDate: string; completed: boolean; createdAt: string };
export declare function istDay(iso: string | null | undefined): string;
export declare function taskIdFor(workId: string): string;
export declare function classroomTasks(work: LeftoverWork[], existing?: Array<{ id: string }>, now?: Date): ClassroomStudyTask[];
export declare function classroomIcs(work: LeftoverWork[], now?: Date): string;
