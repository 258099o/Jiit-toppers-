import 'server-only';

import {
  PORTAL_API, localName, normalizeAttendance, normalizeAttendanceMeta, normalizeExamEvents, normalizeExamSchedule,
  normalizeExamSemesters, normalizeFaculties, normalizeFeeSummary, normalizeGradeCard, normalizeHostel, normalizeRegistrations,
  normalizeSession, normalizeSgpa, portalErrorMessage, sealPayload, type PortalSession,
} from '@/lib/portal/protocol.mjs';

/**
 * Stateless relay to the JIIT student portal.
 *
 * Browsers cannot call the portal directly from another origin, so these
 * requests go through our server. Nothing is stored: the password is used
 * once to obtain the portal's own token and then dropped, and the token lives
 * only in the student's browser tab. Request bodies are never logged.
 */

export type PortalFailure = { ok: false; code: 'PORTAL_REJECTED' | 'SESSION_EXPIRED' | 'PORTAL_UNAVAILABLE' | 'PORTAL_UNREACHABLE' | 'PORTAL_BAD_RESPONSE'; message: string | null };
export type PortalResult<T> = { ok: true; data: T } | PortalFailure;

const TIMEOUT_MS = 15_000;

type Body = { kind: 'raw'; value: string } | { kind: 'json'; value: unknown };

async function call(path: string, options: { method?: 'GET' | 'POST'; body?: Body; token?: string } = {}): Promise<PortalResult<Record<string, unknown>>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', LocalName: await localName() };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  let response: Response;
  try {
    response = await fetch(`${PORTAL_API}${path}`, {
      method: options.method ?? 'POST',
      headers,
      body: options.body ? (options.body.kind === 'raw' ? options.body.value : JSON.stringify(options.body.value)) : undefined,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, code: 'PORTAL_UNREACHABLE', message: null };
  }
  if (response.status === 401) return { ok: false, code: 'SESSION_EXPIRED', message: null };
  if (response.status === 513 || response.status >= 500) return { ok: false, code: 'PORTAL_UNAVAILABLE', message: null };

  let json: Record<string, unknown>;
  try {
    json = (await response.json()) as Record<string, unknown>;
  } catch {
    return { ok: false, code: 'PORTAL_BAD_RESPONSE', message: null };
  }
  const status = json.status as { responseStatus?: string } | string | undefined;
  if (!response.ok || (status && typeof status === 'object' && status.responseStatus !== 'Success')) {
    return { ok: false, code: response.status === 403 ? 'SESSION_EXPIRED' : 'PORTAL_REJECTED', message: portalErrorMessage(json) };
  }
  return { ok: true, data: (json.response ?? {}) as Record<string, unknown> };
}

const sealed = async (value: unknown): Promise<Body> => ({ kind: 'json', value: await sealPayload(value) });

export async function fetchCaptcha(): Promise<PortalResult<{ hidden: string; image: string }>> {
  const result = await call('/token/getcaptcha', { method: 'GET' });
  if (!result.ok) return result;
  const captcha = result.data.captcha as { hidden?: unknown; image?: unknown } | undefined;
  if (typeof captcha?.hidden !== 'string' || typeof captcha.image !== 'string' || captcha.image.length > 200_000) {
    return { ok: false, code: 'PORTAL_BAD_RESPONSE', message: null };
  }
  return { ok: true, data: { hidden: captcha.hidden, image: captcha.image } };
}

/** Student sign-in with the portal's own two-step flow and captcha. */
export async function portalLogin(input: { enrollment: string; password: string; captcha: string; hidden: string }): Promise<PortalResult<PortalSession>> {
  const pre = await call('/token/pretoken-check', {
    body: { kind: 'raw', value: await sealPayload({ username: input.enrollment, usertype: 'S', captcha: { captcha: input.captcha, hidden: input.hidden } }) },
  });
  if (!pre.ok) return pre;

  const second: Record<string, unknown> = { ...pre.data };
  delete second.rejectedData;
  second.Modulename = 'STUDENTMODULE';
  second.passwordotpvalue = input.password;
  const token = await call('/token/generatewebtoken', { body: { kind: 'raw', value: await sealPayload(second) } });
  if (!token.ok) return token;

  const session = normalizeSession(token.data.regdata);
  return session ? { ok: true, data: session } : { ok: false, code: 'PORTAL_BAD_RESPONSE', message: null };
}

export type PortalContext = Pick<PortalSession, 'token' | 'instituteId' | 'memberId' | 'clientId' | 'memberType' | 'name' | 'enrollmentNo'>;

export async function attendanceMeta(ctx: PortalContext) {
  const result = await call('/StudentClassAttendance/getstudentInforegistrationforattendence', {
    token: ctx.token,
    body: { kind: 'json', value: { clientid: ctx.clientId, instituteid: ctx.instituteId, membertype: ctx.memberType } },
  });
  return result.ok ? { ok: true as const, data: normalizeAttendanceMeta(result.data) } : result;
}

export async function attendance(ctx: PortalContext, semester: { id: string; code: string }, styNumber: string) {
  const result = await call('/StudentClassAttendance/getstudentattendancedetail', {
    token: ctx.token,
    body: await sealed({ clientid: ctx.clientId, instituteid: ctx.instituteId, registrationcode: semester.code, registrationid: semester.id, stynumber: styNumber }),
  });
  return result.ok ? { ok: true as const, data: normalizeAttendance(result.data) } : result;
}

export async function examSemesters(ctx: PortalContext) {
  const result = await call('/studentcommonsontroller/getsemestercode-withstudentexamevents', {
    token: ctx.token,
    body: await sealed({ clientid: ctx.clientId, instituteid: ctx.instituteId, memberid: ctx.memberId }),
  });
  return result.ok ? { ok: true as const, data: normalizeExamSemesters(result.data) } : result;
}

export async function examEvents(ctx: PortalContext, registrationId: string) {
  // The portal spells this field "registationid".
  const result = await call('/studentcommonsontroller/getstudentexamevents', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, registationid: registrationId }),
  });
  return result.ok ? { ok: true as const, data: normalizeExamEvents(result.data) } : result;
}

export async function examSchedule(ctx: PortalContext, registrationId: string, examEventId: string) {
  const result = await call('/studentsttattview/getstudent-examschedule', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, registrationid: registrationId, exameventid: examEventId }),
  });
  return result.ok ? { ok: true as const, data: normalizeExamSchedule(result.data) } : result;
}

export async function semesterGrades(ctx: PortalContext) {
  const master = await call('/studentsgpacgpa/checkIfstudentmasterexist', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, studentid: ctx.memberId, name: ctx.name, enrollmentno: ctx.enrollmentNo }),
  });
  if (!master.ok) return master;
  const styNumber = (master.data.studentlov as { currentsemester?: unknown } | undefined)?.currentsemester;
  const result = await call('/studentsgpacgpa/getallsemesterdata', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, studentid: ctx.memberId, stynumber: styNumber ?? '' }),
  });
  return result.ok ? { ok: true as const, data: normalizeSgpa(result.data) } : result;
}

/** Semesters the student registered for (used for subjects & faculty). */
export async function registrations(ctx: PortalContext) {
  const result = await call('/reqsubfaculty/getregistrationList', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, studentid: ctx.memberId }),
  });
  return result.ok ? { ok: true as const, data: normalizeRegistrations(result.data) } : result;
}

export async function subjectFaculties(ctx: PortalContext, registrationId: string) {
  const result = await call('/reqsubfaculty/getfaculties', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, studentid: ctx.memberId, registrationid: registrationId }),
  });
  return result.ok ? { ok: true as const, data: normalizeFaculties(result.data) } : result;
}

/** Semesters with a published grade card. */
export async function gradeCardSemesters(ctx: PortalContext) {
  const result = await call('/studentgradecard/getregistrationList', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId }),
  });
  return result.ok ? { ok: true as const, data: normalizeRegistrations(result.data) } : result;
}

export async function gradeCard(ctx: PortalContext, registrationId: string) {
  const info = await call('/studentgradecard/getstudentinfo', { token: ctx.token, body: await sealed({ instituteid: ctx.instituteId }) });
  if (!info.ok) return info;
  const student = (info.data.studentinfo ?? info.data) as { branchid?: unknown; programid?: unknown };
  const result = await call('/studentgradecard/showstudentgradecard', {
    token: ctx.token,
    body: await sealed({ branchid: student.branchid ?? '', instituteid: ctx.instituteId, programid: student.programid ?? '', registrationid: registrationId }),
  });
  return result.ok ? { ok: true as const, data: normalizeGradeCard(result.data) } : result;
}

export async function feeSummary(ctx: PortalContext) {
  const result = await call('/studentfeeledger/loadfeesummary', { token: ctx.token, body: { kind: 'json', value: { instituteid: ctx.instituteId } } });
  return result.ok ? { ok: true as const, data: normalizeFeeSummary(result.data) } : result;
}

export async function hostelDetail(ctx: PortalContext) {
  const result = await call('/myhostelallocationdetail/gethostelallocationdetail', {
    token: ctx.token,
    body: { kind: 'json', value: { clientid: ctx.clientId, instituteid: ctx.instituteId, studentid: ctx.memberId } },
  });
  // Day scholars get an error from the portal; treat that as "no hostel".
  if (!result.ok && result.code === 'PORTAL_REJECTED') return { ok: true as const, data: null };
  return result.ok ? { ok: true as const, data: normalizeHostel(result.data) } : result;
}
