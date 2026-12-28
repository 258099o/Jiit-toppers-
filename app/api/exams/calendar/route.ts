import { type NextRequest } from 'next/server';
import { buildExamCalendar } from '@/lib/academic/exam-calendar.mjs';
import { loadPublishedExams } from '@/lib/server/exams';
import { allowAsync } from '@/lib/server/ip-throttle';

/** Public .ics feed of published exam dates. Contains no personal data. */
export async function GET(request: NextRequest) {
  if (!(await allowAsync('exams:calendar', request, 60, 60_000))) {
    return Response.json({ error: 'RATE_LIMITED' }, { status: 429 });
  }
  const semesterParam = Number(new URL(request.url).searchParams.get('semester'));
  const semester = Number.isInteger(semesterParam) && semesterParam >= 1 && semesterParam <= 10 ? semesterParam : undefined;
  const exams = await loadPublishedExams(semester);
  if (!exams) return Response.json({ error: 'EXAMS_UNAVAILABLE' }, { status: 503 });

  const calendar = buildExamCalendar(
    exams
      .filter(exam => exam.startsAt)
      .map(exam => ({
        id: exam.id,
        title: exam.title,
        subjectCode: [exam.subjectLabel, exam.type.replace('_', ' ')].filter(Boolean).join(' · '),
        startsAt: (exam.startsAt as Date).toISOString(),
        endsAt: exam.endsAt && exam.endsAt > (exam.startsAt as Date) ? exam.endsAt.toISOString() : null,
        venue: exam.room ?? '',
        sourceUrl: exam.sourceUrl ?? '',
      })),
  );
  return new Response(calendar, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="jiit-exams${semester ? `-sem${semester}` : ''}.ics"`,
      'Cache-Control': 'public, max-age=300',
    },
  });
}
