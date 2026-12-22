export type RevisionItem = { topic: string; kind: 'learn' | 'review' | 'mock' };
export type RevisionPlan = { ok: true; days: { date: string; items: RevisionItem[] }[] } | { ok: false; reason: 'NO_TOPICS' | 'INVALID_DATE' | 'TOO_CLOSE' };
export function buildRevisionPlan(input: { topics: string[]; startDate: string; examDate: string; reviewOffsets?: number[] }): RevisionPlan;
