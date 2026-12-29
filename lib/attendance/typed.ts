import 'server-only';

import { studentDb } from '@/lib/db/as-student';

export type TypedSubject = { key: string; code: string; name: string; held: number; attended: number; target: number; savedAt: string };

/** Attendance the student typed in for their latest semester. Null when the database could not be read. */
export async function loadTypedAttendance(userId: string): Promise<{ term: string; subjects: TypedSubject[] } | null> {
  try {
    const term = await studentDb(userId).academicTerm.findFirst({
      where: { userId, subjects: { some: { attendanceSnapshots: { some: { classesHeld: { gt: 0 } } } } } },
      orderBy: [{ academicYear: 'desc' }, { semesterNumber: 'desc' }],
      select: {
        label: true,
        subjects: {
          where: { userId }, orderBy: { code: 'asc' },
          select: { id: true, code: true, name: true, attendanceSnapshots: { where: { userId }, orderBy: { observedAt: 'desc' }, take: 1, select: { classesHeld: true, classesAttended: true, targetPercent: true, observedAt: true } } },
        },
      },
    });
    return {
      term: term?.label ?? '',
      subjects: (term?.subjects ?? []).flatMap(subject => {
        const last = subject.attendanceSnapshots[0];
        return last && last.classesHeld > 0
          ? [{ key: subject.id, code: subject.code, name: subject.name, held: last.classesHeld, attended: last.classesAttended, target: Number(last.targetPercent), savedAt: last.observedAt.toISOString() }]
          : [];
      }),
    };
  } catch {
    return null;
  }
}
