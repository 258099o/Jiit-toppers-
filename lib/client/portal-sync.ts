'use client';

import { portalCall } from '@/components/portal/use-portal-call';
import { saveAttendanceSnapshot } from '@/lib/client/portal-store';
import { rememberAttendance } from '@/lib/client/attendance-history';
import { currentJiitRecord, saveJiitRecord } from '@/lib/client/jiit-record';
import { addSlotsToPlanner } from '@/lib/client/exam-planner';
import type { ExamEvent, ExamMarkRow, GradeCardRow, ExamSlot, PortalSemester, PortalSession, SemesterGrade, SubjectAttendance, SubjectFaculty } from '@/lib/portal/protocol.mjs';

export type SyncOutcome = { expired: boolean; synced: string[]; failed: string[] };

const now = () => new Date().toISOString();

/**
 * Pulls everything a student checks on the portal in one go, with their own
 * session: attendance, the datesheet, results, and this semester's subjects
 * with their credits and any marks JIIT returns as data (the marks sheet
 * itself is a PDF, opened on demand). Each part is saved as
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
    // The newest semester is often registered before it has any exams; use the newest one that does.
    let semester: PortalSemester | undefined;
    let found: ExamEvent[] = [];
    for (const candidate of semesters.data.slice(0, 3)) {
      const events = await portalCall<ExamEvent[]>(session, { op: 'exam-events', registrationId: candidate.id });
      if (!events.ok) { if (events.expired) return note('datesheet', false, true); continue; }
      if (events.data.length) { semester = candidate; found = events.data; break; }
    }
    if (!semester) return note('datesheet', true);
    const events = { data: found };
    const withSlots: { name: string; slots: ExamSlot[] }[] = [];
    for (const event of events.data.slice(0, 4)) {
      const slots = await portalCall<ExamSlot[]>(session, { op: 'exam-schedule', registrationId: event.registrationId || semester.id, examEventId: event.id });
      if (slots.ok) withSlots.push({ name: event.name, slots: slots.data });
    }
    saveJiitRecord({ exams: { semesterCode: semester.code, savedAt: now(), events: withSlots } });
    // Upcoming papers go straight into the exam planner: countdowns, the exam-day checklist and reminders need no copying.
    for (const event of withSlots) addSlotsToPlanner(event.slots, event.name, { upcomingOnly: true });
    note('datesheet', true);
  })();

  const resultsJob = (async () => {
    const grades = await portalCall<SemesterGrade[]>(session, { op: 'grades' });
    if (!grades.ok) return note('results', false, grades.expired);
    saveJiitRecord({ results: { savedAt: now(), semesters: grades.data } });
    note('results', true);
  })();

  // This semester's subjects and credits (for the grade predictor), and marks when the portal has them as data.
  const subjectsJob = (async () => {
    const semesters = await portalCall<PortalSemester[]>(session, { op: 'marks-semesters' });
    if (!semesters.ok || !semesters.data.length) return note('subjects', false, !semesters.ok && semesters.expired);
    await attendanceJob;
    const current = currentJiitRecord()?.attendance?.semesterCode;
    const semester = semesters.data.find(s => s.code === current) ?? semesters.data[0];
    const [faculty, marks] = await Promise.all([
      portalCall<{ subjects: SubjectFaculty[] }>(session, { op: 'subject-faculties', registrationId: semester.id }),
      portalCall<{ rows: ExamMarkRow[] }>(session, { op: 'marks', registrationId: semester.id }),
    ]);
    if (faculty.ok && faculty.data.subjects.length) {
      saveJiitRecord({ subjects: { semesterCode: semester.code, savedAt: now(), list: faculty.data.subjects.map(s => ({ code: s.code, name: s.name, credits: s.credits })) } });
    }
    if (marks.ok && marks.data.rows.length) saveJiitRecord({ marks: { semesterCode: semester.code, savedAt: now(), rows: marks.data.rows } });
    note('subjects', faculty.ok, !faculty.ok && faculty.expired);
  })();

  // Every grade card, so the grade predictor can learn how this student does by subject.
  const gradeCardsJob = (async () => {
    const list = await portalCall<PortalSemester[]>(session, { op: 'grade-card-semesters' });
    if (!list.ok) return note('grade cards', false, list.expired);
    const cards = [];
    for (const semester of [...list.data].reverse().slice(-10)) {
      const card = await portalCall<{ subjects: GradeCardRow[] }>(session, { op: 'grade-card', registrationId: semester.id });
      if (card.ok && card.data.subjects.length) cards.push({ code: semester.code, subjects: card.data.subjects });
    }
    if (cards.length) saveJiitRecord({ gradeCards: { savedAt: now(), semesters: cards } });
    note('grade cards', cards.length > 0 || list.data.length === 0);
  })();

  await Promise.allSettled([attendanceJob, examsJob, resultsJob, subjectsJob, gradeCardsJob]);
  return outcome;
}
