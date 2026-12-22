import 'server-only';

import { isDatabaseConfigured, prisma } from '@/lib/prisma';

export const publishedExamSelect = {
  id: true,
  title: true,
  type: true,
  startsAt: true,
  endsAt: true,
  room: true,
  syllabus: true,
  sourceUrl: true,
  sourceCheckedAt: true,
  trust: true,
  subjectLabel: true,
  semester: true,
} as const;

/** Published, upcoming exams (from three hours ago onward). null when the database is unavailable. */
export async function loadPublishedExams(semester?: number) {
  if (!isDatabaseConfigured()) return null;
  try {
    return await prisma.exam.findMany({
      where: {
        status: 'PUBLISHED',
        startsAt: { gte: new Date(Date.now() - 3 * 3_600_000) },
        ...(semester ? { OR: [{ semester }, { semester: null }] } : {}),
      },
      orderBy: { startsAt: 'asc' },
      take: 60,
      select: publishedExamSelect,
    });
  } catch {
    return null;
  }
}
