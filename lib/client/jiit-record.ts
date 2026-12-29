'use client';

import { useSyncExternalStore } from 'react';
import type { ExamMarkRow, ExamSlot, GradeCardRow, SemesterGrade, SubjectAttendance } from '@/lib/portal/protocol.mjs';

/** This semester's registered subjects with their credits. */
export type RecordSubject = { code: string; name: string; credits: number | null };

/**
 * The last copy of the student's own JIIT portal data: attendance, datesheet,
 * marks and results. It holds no portal token, so it can follow the student's
 * account to every device and stays readable after JIIT ends the session.
 */
export const JIIT_RECORD_KEY = 'jiit-toppers:jiit-record:v1';
const EVENT = 'jiit-toppers:jiit-record-changed';

/** Set when the student imported this part themselves; missing when it came from JIIT over their own session. */
type Imported = { source?: 'import' };

export type JiitRecord = {
  name?: string;
  enrollmentNo?: string;
  attendance?: { semesterCode: string; styNumber?: string; savedAt: string; subjects: SubjectAttendance[] } & Imported;
  exams?: { semesterCode: string; savedAt: string; events: { name: string; slots: ExamSlot[] }[] } & Imported;
  marks?: { semesterCode: string; savedAt: string; rows: ExamMarkRow[] } & Imported;
  results?: { savedAt: string; semesters: SemesterGrade[] } & Imported;
  subjects?: { semesterCode: string; savedAt: string; list: RecordSubject[] };
  /** Every published grade card, oldest first: what the grade predictor learns from. */
  gradeCards?: { savedAt: string; semesters: Array<{ code: string; subjects: GradeCardRow[] }> };
};

let cacheRaw: string | null | undefined;
let cacheValue: JiitRecord | null = null;

function readRaw() {
  try { return window.localStorage.getItem(JIIT_RECORD_KEY); } catch { return null; }
}

export function currentJiitRecord(): JiitRecord | null {
  const raw = readRaw();
  if (raw === cacheRaw) return cacheValue;
  cacheRaw = raw;
  try { cacheValue = raw ? (JSON.parse(raw) as JiitRecord) : null; } catch { cacheValue = null; }
  return cacheValue;
}

/** Merges a part into the record; parts that came back empty don't erase what was saved. */
export function saveJiitRecord(part: Partial<JiitRecord>) {
  const next = { ...(currentJiitRecord() ?? {}), ...Object.fromEntries(Object.entries(part).filter(([, value]) => value !== undefined)) };
  try { window.localStorage.setItem(JIIT_RECORD_KEY, JSON.stringify(next)); } catch { return; }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener(EVENT, callback); window.removeEventListener('storage', callback); };
}

export function useJiitRecord() {
  return useSyncExternalStore(subscribe, currentJiitRecord, () => null);
}
