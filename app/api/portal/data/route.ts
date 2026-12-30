import { type NextRequest } from 'next/server';
import { jsonNoStore, parseBody, sameOrigin } from '@/lib/http/api';
import { portalDataSchema } from '@/lib/portal/schemas';
import { clientIp, limitAddress, limitKey } from '@/lib/server/ip-throttle';
import {
  attendance, attendanceMeta, renewSession, examEvents, examMarks, marksSemesters, examSchedule, examSemesters, feeSummary, gradeCard, gradeCardSemesters, hostelDetail,
  registrations, semesterGrades, subjectFaculties, type PortalFailure,
} from '@/lib/server/portal';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Read-only portal data for the signed-in student's own token. Only these operations are relayed. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return jsonNoStore({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
  const limited = await limitAddress('portal-data', request, 1800, 10 * 60_000);
  if (limited) return limited;
  const parsed = await parseBody(request, portalDataSchema, 8_000, 'INVALID_PORTAL_REQUEST');
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  // Nobody signs in here, so each student is told apart by portal id, on this address only.
  const over = await limitKey('portal-data:student', `${clientIp(request)}:${body.ctx.instituteId}:${body.ctx.memberId}`, 90, 10 * 60_000);
  if (over) return over;
  const result =
    body.op === 'renew' ? await renewSession(body.ctx)
    : body.op === 'attendance-meta' ? await attendanceMeta(body.ctx)
    : body.op === 'attendance' ? await attendance(body.ctx, body.semester, body.styNumber)
    : body.op === 'exam-semesters' ? await examSemesters(body.ctx)
    : body.op === 'exam-events' ? await examEvents(body.ctx, body.registrationId)
    : body.op === 'exam-schedule' ? await examSchedule(body.ctx, body.registrationId, body.examEventId)
    : body.op === 'registrations' ? await registrations(body.ctx)
    : body.op === 'subject-faculties' ? await subjectFaculties(body.ctx, body.registrationId)
    : body.op === 'grade-card-semesters' ? await gradeCardSemesters(body.ctx)
    : body.op === 'grade-card' ? await gradeCard(body.ctx, body.registrationId)
    : body.op === 'fees' ? await feeSummary(body.ctx)
    : body.op === 'hostel' ? await hostelDetail(body.ctx)
    : body.op === 'marks-semesters' ? await marksSemesters(body.ctx)
    : body.op === 'marks' ? await examMarks(body.ctx, body.registrationId)
    : await semesterGrades(body.ctx);

  if (!result.ok) {
    const failure = result as PortalFailure;
    return jsonNoStore({ error: failure.code, message: failure.message }, failure.code === 'SESSION_EXPIRED' ? 401 : 502);
  }
  return jsonNoStore({ data: result.data });
}
