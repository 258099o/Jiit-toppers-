'use client';

import { portalCall } from '@/components/portal/use-portal-call';
import { saveAttendanceSnapshot } from '@/lib/client/portal-store';
import { rememberAttendance } from '@/lib/client/attendance-history';
import { saveJiitRecord } from '@/lib/client/jiit-record';
import type { ExamEvent, ExamMarkRow, ExamSlot, PortalSemester, PortalSession, SemesterGrade, SubjectAttendance } from '@/lib/portal/protocol.mjs';

export type SyncOutcome = { expired: boolean; synced: string[]; failed: string[] };

const now = () => new Date().toISOString();

/**
 * Pulls everything a student checks on the portal in one go, with their own
 * session: attendance, the datesheet, marks and results. Each part is saved as
 * soon as it arrives and a part that fails leaves its last copy in place.
 */
export async function syncEverything(session: PortalSession): Promise<SyncOutcome> {
  const outcome: SyncOutcome = { expired: false, synced: [], failed: [] };
  const note = (part: string, ok: boolean, expired = false) => {
    (ok ? outcome.synced : outcome.failed).push(part);
    if (expired) outcome.expired = true;
  };
  saveJiitRecord({ name: session.name || undefined, enrollmentNo: session.enrollmentNo || undefined });

  const attendanceJob = (async () => {
    const meta = await portalCall<{ styNumber: string; semesters: PortalSemester[] }>(session, { op: 'attendance-meta' });
    if (!meta.ok) return note('attendance', false, meta.expired);
    const semester = meta.data.semesters[0];
    if (!semester) return note('attendance', true);
    const result = await portalCall<SubjectAttendance[]>(session, { op: 'attendance', semester, styNumber: meta.data.styNumber });
    if (!result.ok) return note('attendance', false, result.expired);
    const savedAt = now();
    saveAttendanceSnapshot({ semesterCode: semester.code, savedAt, subjects: result.data });
    rememberAttendance(semester.code, result.data);
    saveJiitRecord({ attendance: { semesterCode: semester.code, styNumber: meta.data.styNumber, savedAt, subjects: result.data } });
    note('attendance', true);
  })();

  const examsJob = (async () => {
    const semesters = await portalCall<PortalSemester[]>(session, { op: 'exam-semesters' });
    if (!semesters.ok) return note('datesheet', false, semesters.expired);
    const semester = semesters.data[0];
    if (!semester) return note('datesheet', true);
    const events = await portalCall<ExamEvent[]>(session, { op: 'exam-events', registrationId: semester.id });
    if (!events.ok) return note('datesheet', false, events.expired);
    const withSlots: { name: string; slots: ExamSlot[] }[] = [];
    for (const event of events.data.slice(0, 4)) {
      const slots = await portalCall<ExamSlot[]>(session, { op: 'exam-schedule', registrationId: event.registrationId || semester.id, examEventId: event.id });
      if (slots.ok) withSlots.push({ name: event.name, slots: slots.data });
    }
    saveJiitRecord({ exams: { semesterCode: semester.code, savedAt: now(), events: withSlots } });
    note('datesheet', true);
  })();

  const marksJob = (async () => {
    const semesters = await portalCall<PortalSemester[]>(session, { op: 'marks-semesters' });
    if (!semesters.ok) return note('marks', false, semesters.expired);
    const semester = semesters.data[0];
    if (!semester) return note('marks', true);
    const marks = await portalCall<{ rows: ExamMarkRow[] }>(session, { op: 'marks', registrationId: semester.id });
    if (!marks.ok) return note('marks', false, marks.expired);
    saveJiitRecord({ marks: { semesterCode: semester.code, savedAt: now(), rows: marks.data.rows } });
    note('marks', true);
  })();

  const resultsJob = (async () => {
    const grades = await portalCall<SemesterGrade[]>(session, { op: 'grades' });
    if (!grades.ok) return note('results', false, grades.expired);
    saveJiitRecord({ results: { savedAt: now(), semesters: grades.data } });
    note('results', true);
  })();

  await Promise.allSettled([attendanceJob, examsJob, marksJob, resultsJob]);
  return outcome;
}
