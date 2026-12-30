import 'server-only';

import { CircuitOpenError, getCircuitBreaker } from '@/lib/http/circuit-breaker.mjs';
import {
  PORTAL_API, countClasses, localName, normalizeAttendance, subjectComponentIds, normalizeAttendanceMeta, normalizeExamEvents, normalizeExamSchedule,
  normalizeExamMarks, normalizeExamSemesters, normalizeFaculties, normalizeMarksSemesters, normalizeFeeSummary, normalizeGradeCard, normalizeHostel, normalizeRegistrations,
  normalizeSgpa, portalErrorMessage, type PortalSession,
} from '@/lib/portal/protocol.mjs';

/**
 * Stateless relay to the JIIT student portal.
 *
 * Browsers cannot call the portal directly from another origin, so these
 * requests go through our server. Nothing is stored: the student signs in on
 * JIIT's own portal (Google), brings that session over themselves, and the
 * token lives only in their browser. Request bodies are never logged.
 */

export type PortalFailure = { ok: false; code: 'PORTAL_REJECTED' | 'SESSION_EXPIRED' | 'PORTAL_UNAVAILABLE' | 'PORTAL_UNREACHABLE' | 'PORTAL_BAD_RESPONSE'; message: string | null };
export type PortalResult<T> = { ok: true; data: T } | PortalFailure;

const TIMEOUT_MS = 35_000;
const PORTAL_ORIGIN = new URL(PORTAL_API).origin;
const PORTAL_REFERER = `${PORTAL_ORIGIN}/studentportal/`;
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const portalBreaker = getCircuitBreaker('jiit-portal', { failureThreshold: 5, cooldownMs: 30_000 });
let portalClockSkewMs = 0;

/** Optional external HTTPS proxy base (e.g. Render `jiit-proxy` / `/proxy`) when cloud serverless IPs cannot reach port 6011 directly. */
function portalBaseUrl(): string {
  const raw = process.env.PORTAL_PROXY_URL?.trim();
  if (!raw) return PORTAL_API;
  try {
    const parsed = new URL(raw);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if ((parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLocal)) && !parsed.username && !parsed.password) {
      return raw.replace(/\/+$/, '');
    }
  } catch { /* ignore invalid proxy URL and fall back to official portal API */ }
  return PORTAL_API;
}

/** Graceful empty responses for known JIIT 204/404/417/no-record sentinel replies (verified against codelif/ktjiit & xdivyanshh/jiit-proxy). */
function portalEmptyFallback(path: string): Record<string, unknown> | null {
  if (path.includes('getstudentsubjectpersentage')) return { studentAttdsummarylist: [] };
  if (path.includes('getsemestercode-withstudentexamevents')) return { semesterCodeinfo: { semestercode: [] } };
  if (path.includes('reqsubfaculty/getregistrationList')) return { registrations: [] };
  if (path.includes('studentsgpacgpa')) return { semesterList: [] };
  if (path.includes('showstudentgradecard')) return { gradecard: [] };
  if (path.includes('gethostelallocationdetail')) return { presenthosteldetail: null };
  if (path.includes('loadfeesummary')) return { feesummarydata: [] };
  return null;
}

function isKnownNoDataReply(statusCode: number, raw: string, path: string): boolean {
  if (statusCode === 204) return true;
  if (path.includes('getsemestercode-withstudentexamevents') && (statusCode === 401 || statusCode === 404 || statusCode === 417 || /no record found|no exam|unauthorized|invalid token/i.test(raw))) {
    return true;
  }
  return statusCode === 404 || statusCode === 417 || /no attendance found|no record found|no approved request found|not a hosteller|hostel details not found/i.test(raw);
}

function syncClockSkew(dateHeader: string | null) {
  if (!dateHeader) return;
  const parsed = Date.parse(dateHeader);
  if (Number.isFinite(parsed)) portalClockSkewMs = parsed - Date.now();
}

const portalNow = () => new Date(Date.now() + portalClockSkewMs);

type Body = { kind: 'raw'; value: string } | { kind: 'json'; value: unknown };

async function exchange(path: string, options: { method?: 'GET' | 'POST'; body?: Body; token?: string }): Promise<PortalResult<Record<string, unknown>> & { empty?: boolean }> {
  const baseUrl = portalBaseUrl();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/plain, */*',
    LocalName: await localName(portalNow()),
  };
  if (baseUrl === PORTAL_API) {
    headers.Origin = PORTAL_ORIGIN;
    headers.Referer = PORTAL_REFERER;
    headers['User-Agent'] = BROWSER_UA;
  }
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'POST',
      headers,
      body: options.body ? (options.body.kind === 'raw' ? options.body.value : JSON.stringify(options.body.value)) : undefined,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (!(err instanceof CircuitOpenError)) portalBreaker.recordFailure();
    return { ok: false, code: 'PORTAL_UNREACHABLE', message: null };
  }
  syncClockSkew(response.headers.get('date'));
  if (response.status === 513 || response.status >= 500) {
    portalBreaker.recordFailure();
    let message: string | null = null;
    try { message = portalErrorMessage(await response.json()); } catch { /* not JSON */ }
    return { ok: false, code: 'PORTAL_UNAVAILABLE', message };
  }
  portalBreaker.recordSuccess();

  const raw = await response.text().catch(() => '');
  // Around midnight or under load, JIIT answers with an empty 200 (carrying Date header for clock alignment).
  if (response.ok && !raw.trim()) return { ok: true, data: portalEmptyFallback(path) ?? {}, empty: true };
  if (isKnownNoDataReply(response.status, raw, path)) {
    const fallback = portalEmptyFallback(path);
    if (fallback) return { ok: true, data: fallback };
  }
  if (response.status === 401) {
    return { ok: false, code: 'SESSION_EXPIRED', message: null };
  }

  let json: Record<string, unknown>;
  try {
    json = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { ok: false, code: 'PORTAL_BAD_RESPONSE', message: null };
  }
  const status = json.status as { responseStatus?: string } | string | undefined;
  if (!response.ok || (status && typeof status === 'object' && status.responseStatus !== 'Success')) {
    return { ok: false, code: response.status === 403 ? 'SESSION_EXPIRED' : 'PORTAL_REJECTED', message: portalErrorMessage(json) };
  }
  return { ok: true, data: (json.response ?? {}) as Record<string, unknown> };
}

async function call(path: string, options: { method?: 'GET' | 'POST'; body?: Body; token?: string } = {}): Promise<PortalResult<Record<string, unknown>>> {
  if (!portalBreaker.canAttempt()) {
    return { ok: false, code: 'PORTAL_UNAVAILABLE', message: 'JIIT WebKiosk is temporarily unavailable. Retrying automatically shortly.' };
  }
  const first = await exchange(path, options);
  // Mirror ktjiit's Transport: retry once after aligning clock skew / transient gateway drops.
  const shouldRetry =
    (first.ok && first.empty) ||
    (!first.ok && (first.code === 'PORTAL_UNAVAILABLE' || first.code === 'PORTAL_UNREACHABLE'));
  if (!shouldRetry) return first;
  await new Promise(resolve => setTimeout(resolve, 250));
  return exchange(path, options);
}

// Since JIIT moved to Google sign-in, the portal takes plain JSON bodies
// (checked against a live session); the old encrypted bodies now fail.
const sealed = async (value: unknown): Promise<Body> => ({ kind: 'json', value });

export type PortalContext = Pick<PortalSession, 'token' | 'instituteId' | 'memberId' | 'clientId' | 'memberType' | 'name' | 'enrollmentNo' | 'username' | 'tokenDate'>;

/**
 * Asks the portal to extend this session, which is what JIIT's own pages do
 * when a request comes back 401. The token stays the same. JIIT may refuse
 * (then the student signs in again).
 */
async function renewSessionRequest(ctx: PortalContext) {
  const baseUrl = portalBaseUrl();
  return fetch(`${baseUrl}/token/refreshTokenRequest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*', LocalName: await localName(portalNow()), Authorization: `Bearer ${ctx.token}` },
    body: JSON.stringify({ username: ctx.username, tokendate: ctx.tokenDate }),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

export async function renewSession(ctx: PortalContext): Promise<PortalResult<{ renewed: boolean }>> {
  if (!ctx.username || !ctx.tokenDate) return { ok: true, data: { renewed: false } };
  try {
    const response = await renewSessionRequest(ctx);
    syncClockSkew(response.headers.get('date'));
    if (!response.ok) return { ok: true, data: { renewed: false } };
    // The answer is in response.msg (what JIIT's own portal reads). The outer
    // status.responseStatus says "Success" for nearly every reply, so it can't be trusted here.
    const json = (await response.json().catch(() => null)) as { msg?: unknown; response?: { msg?: unknown } } | null;
    return { ok: true, data: { renewed: (json?.response?.msg ?? json?.msg) === 'Success' } };
  } catch {
    return { ok: false, code: 'PORTAL_UNREACHABLE', message: null };
  }
}

export async function attendanceMeta(ctx: PortalContext) {
  // Match ktjiit's exact primary payload ({ instituteid }), then fall back to clientid/membertype if needed.
  let result = await call('/StudentClassAttendance/getstudentInforegistrationforattendence', {
    token: ctx.token,
    body: { kind: 'json', value: { instituteid: ctx.instituteId } },
  });
  if ((!result.ok && result.code !== 'SESSION_EXPIRED') || (result.ok && Object.keys(result.data).length === 0)) {
    const alt = await call('/StudentClassAttendance/getstudentInforegistrationforattendence', {
      token: ctx.token,
      body: { kind: 'json', value: { clientid: ctx.clientId, instituteid: ctx.instituteId, membertype: ctx.memberType } },
    });
    if (alt.ok && Object.keys(alt.data).length > 0) result = alt;
    else if (!result.ok) result = alt;
  }
  if (!result.ok) return result;
  if (Object.keys(result.data).length === 0) {
    return { ok: false as const, code: 'PORTAL_REJECTED' as const, message: 'No attendance registration was returned by the portal.' };
  }
  return { ok: true as const, data: normalizeAttendanceMeta(result.data) };
}

export async function attendance(ctx: PortalContext, semester: { id: string; code: string }, styNumber: string) {
  const result = await call('/StudentClassAttendance/getstudentattendancedetail', {
    token: ctx.token,
    // Same fields the official portal sends since its Google sign-in update.
    body: await sealed({ instituteid: ctx.instituteId, stynumber: styNumber, registrationid: semester.id, registrationcode: semester.code }),
  });
  if (!result.ok) return result;
  const subjects = normalizeAttendance(result.data);
  // JIIT's list now carries only percentages. Its own "details" view lists
  // every class, so the counts come from there.
  const rows = Array.isArray(result.data.studentattendancelist) ? (result.data.studentattendancelist as Record<string, unknown>[]) : [];
  const missing = subjects.flatMap((subject, index) => (subject.held === null && rows[index] ? [index] : []));
  // Two at a time: JIIT drops some of these when more arrive together.
  for (let start = 0; start < missing.length; start += 2) {
    await Promise.all(missing.slice(start, start + 2).map(async index => {
      const counts = (await subjectClassCounts(ctx, semester, rows[index])) ?? (await subjectClassCounts(ctx, semester, rows[index]));
      if (counts) Object.assign(subjects[index], counts);
    }));
  }
  return { ok: true as const, data: subjects };
}

/** Held and attended classes for one subject, from JIIT's class-by-class record. */
async function subjectClassCounts(ctx: PortalContext, semester: { id: string; code: string }, row: Record<string, unknown>) {
  const ids = subjectComponentIds(row);
  if (!ids.length || typeof row.subjectid !== 'string') return null;
  const result = await call('/StudentClassAttendance/getstudentsubjectpersentage', {
    token: ctx.token,
    body: await sealed({
      instituteid: ctx.instituteId, subjectid: row.subjectid, registrationid: semester.id,
      cmpidkey: ids.map(id => ({ subjectcomponentid: id })), subjectcode: row.individualsubjectcode, registrationcode: semester.code,
    }),
  });
  return result.ok ? countClasses(result.data) : null;
}

export async function examSemesters(ctx: PortalContext) {
  let result = await call('/studentcommonsontroller/getsemestercode-withstudentexamevents', {
    token: ctx.token,
    body: await sealed({ clientid: ctx.clientId, instituteid: ctx.instituteId }),
  });
  if (!result.ok && result.code !== 'SESSION_EXPIRED') {
    result = await call('/studentcommonsontroller/getsemestercode-withstudentexamevents', {
      token: ctx.token,
      body: await sealed({ clientid: ctx.clientId, instituteid: ctx.instituteId, memberid: ctx.memberId }),
    });
  }
  return result.ok ? { ok: true as const, data: normalizeExamSemesters(result.data) } : result;
}

export async function examEvents(ctx: PortalContext, registrationId: string) {
  // The portal spells this field "registationid".
  let result = await call('/studentcommonsontroller/getstudentexamevents', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, registationid: registrationId }),
  });
  // Some portal builds take the corrected spelling instead.
  if (!result.ok && result.code !== 'SESSION_EXPIRED') {
    result = await call('/studentcommonsontroller/getstudentexamevents', {
      token: ctx.token,
      body: await sealed({ instituteid: ctx.instituteId, registrationid: registrationId }),
    });
  }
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
  // The results page first asks the portal for the student's own record; its
  // studentid is not always the sign-in user id.
  const info = await call('/studentsgpacgpa/loadData', { token: ctx.token, body: await sealed({ instituteid: ctx.instituteId }) });
  const student = info.ok && Array.isArray(info.data.studentInfo) ? (info.data.studentInfo[0] as Record<string, unknown> | undefined) : undefined;
  const studentId = String(student?.studentid ?? ctx.memberId);
  const master = await call('/studentsgpacgpa/checkIfstudentmasterexist', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, studentid: studentId, name: String(student?.name ?? ctx.name), enrollmentno: String(student?.enrollmentno ?? ctx.enrollmentNo) }),
  });
  // The master check only confirms the record; carry on without it if it fails.
  if (!master.ok && master.code === 'SESSION_EXPIRED') return master;
  const styNumber = ((master.ok ? master.data.studentlov : undefined) as { currentsemester?: unknown } | undefined)?.currentsemester;
  const result = await call('/studentsgpacgpa/getallsemesterdata', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, studentid: studentId, stynumber: styNumber ?? student?.stynumber ?? '' }),
  });
  return result.ok ? { ok: true as const, data: normalizeSgpa(result.data) } : result;
}

/** Semesters the student registered for (used for subjects & faculty). */
export async function registrations(ctx: PortalContext) {
  let result = await call('/reqsubfaculty/getregistrationList', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId }),
  });
  if (!result.ok && result.code !== 'SESSION_EXPIRED') {
    result = await call('/reqsubfaculty/getregistrationList', {
      token: ctx.token,
      body: await sealed({ instituteid: ctx.instituteId, studentid: ctx.memberId }),
    });
  }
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

export async function marksSemesters(ctx: PortalContext) {
  const result = await call('/studentcommonsontroller/getsemestercode-exammarks', { token: ctx.token, body: await sealed({ instituteid: ctx.instituteId }) });
  return result.ok ? { ok: true as const, data: normalizeMarksSemesters(result.data) } : result;
}

export async function examMarks(ctx: PortalContext, registrationId: string) {
  // The official page sends companyid from session storage, which is empty for students.
  const result = await call('/studentsexamview/getstudent-exammarks', {
    token: ctx.token,
    body: await sealed({ instituteid: ctx.instituteId, registrationid: registrationId }),
  });
  return result.ok ? { ok: true as const, data: normalizeExamMarks(result.data) } : result;
}

/**
 * JIIT's own "Subject Marks (Event Wise)" PDF for one semester, fetched with
 * the student's session and handed straight back to them. Nothing is kept.
 */
export async function marksPdf(ctx: PortalContext, registrationId: string, registrationCode: string): Promise<PortalResult<ArrayBuffer>> {
  const path = `/studentsexamview/printstudent-exammarks/${encodeURIComponent(ctx.instituteId)}/${encodeURIComponent(registrationId)}/${encodeURIComponent(registrationCode)}`;
  const baseUrl = portalBaseUrl();
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      headers: { LocalName: await localName(portalNow()), Authorization: `Bearer ${ctx.token}` },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return { ok: false, code: 'PORTAL_UNREACHABLE', message: null };
  }
  if (response.status === 401 || response.status === 403) return { ok: false, code: 'SESSION_EXPIRED', message: null };
  if (!response.ok) return { ok: false, code: 'PORTAL_UNAVAILABLE', message: null };
  const bytes = await response.arrayBuffer();
  // A real PDF starts with "%PDF"; anything else (an error page) is not passed on.
  const head = new Uint8Array(bytes.slice(0, 4));
  if (bytes.byteLength > 8_000_000 || String.fromCharCode(...head) !== '%PDF') return { ok: false, code: 'PORTAL_BAD_RESPONSE', message: null };
  return { ok: true, data: bytes };
}
