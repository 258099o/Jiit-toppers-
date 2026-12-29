import 'server-only';

import { summarizeAcademics, type AcademicSummary } from '@/lib/academic-summary.mjs';
import { studentDb } from '@/lib/db/as-student';

/** Loads and summarises the signed-in student's own records. Returns null if the database is unreachable. */
export async function loadAcademicSummary(userId: string): Promise<AcademicSummary | null> {
  try {
    const terms = await studentDb(userId).academicTerm.findMany({
      where: { userId },
      select: {
        id: true,
        label: true,
        academicYear: true,
        semesterNumber: true,
        subjects: {
          where: { userId },
          orderBy: { code: 'asc' },
          select: {
            id: true,
            code: true,
            name: true,
            credits: true,
            grades: { where: { userId }, orderBy: { observedAt: 'desc' }, take: 1, select: { gradePoint: true } },
            attendanceSnapshots: { where: { userId }, orderBy: { observedAt: 'desc' }, take: 1, select: { classesHeld: true, classesAttended: true, targetPercent: true } },
          },
        },
      },
    });
    return summarizeAcademics(
      terms.map(term => ({
        id: term.id,
        label: term.label,
        academicYear: term.academicYear,
        semesterNumber: term.semesterNumber,
        subjects: term.subjects.map(subject => {
          const grade = subject.grades[0];
          const attendance = subject.attendanceSnapshots[0];
          return {
            id: subject.id,
            code: subject.code,
            name: subject.name,
            credits: Number(subject.credits),
            gradePoint: grade ? Number(grade.gradePoint) : null,
            held: attendance?.classesHeld ?? null,
            attended: attendance?.classesAttended ?? null,
            target: attendance ? Number(attendance.targetPercent) : null,
          };
        }),
      })),
    );
  } catch {
    return null;
  }
}
