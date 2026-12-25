import 'server-only';

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { secureCookieOptions } from '@/lib/auth/cookie-options';
import { readClassroomResponse, readGoogleToken } from '@/lib/classroom/upstream.mjs';
import { classifyWork, sortWork } from '@/lib/classroom/leftover.mjs';

/**
 * Google Classroom, read-only, for the signed-in student.
 *
 * The student links their Google account once (OAuth, offline access). The
 * tokens are kept only in an encrypted, httpOnly cookie on their own browser,
 * bound to their account here, never in the database and never sent to the
 * page. Needs GOOGLE_CLASSROOM_CLIENT_ID, GOOGLE_CLASSROOM_CLIENT_SECRET and
 * CLASSROOM_TOKEN_SECRET; without them Classroom shows as "not set up".
 */

export const CLASSROOM_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  // Posted materials (tutorial sheets, notes) for Quiz me. Students who linked before this was added reconnect once.
  'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
];

const TOKEN_COOKIE = 'jt_classroom';
const STATE_COOKIE = 'jt_classroom_state';
const API = 'https://classroom.googleapis.com/v1';
const MAX_COURSES = 40;

async function inBatches<T, R>(items: T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(run))));
  return out;
}

type Tokens = { uid: string; refresh: string | null; access: string; exp: number };

export function classroomConfig() {
  const clientId = process.env.GOOGLE_CLASSROOM_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLASSROOM_CLIENT_SECRET?.trim();
  const secret = process.env.CLASSROOM_TOKEN_SECRET?.trim();
  if (!clientId || !clientSecret || !secret || secret.length < 32) return null;
  return { clientId, clientSecret, key: createHash('sha256').update(secret).digest() };
}

function seal(value: unknown, key: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

function open<T>(sealed: string | undefined, key: Buffer): T | null {
  if (!sealed) return null;
  try {
    const raw = Buffer.from(sealed, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')) as T;
  } catch {
    return null;
  }
}

const cookieBase = (request: NextRequest) => {
  const opts = secureCookieOptions(request, { maxAge: 600, sameSite: 'lax' });
  return { httpOnly: opts.httpOnly, secure: opts.secure, sameSite: opts.sameSite, path: opts.path };
};

export function redirectUri(request: NextRequest) {
  return `${request.nextUrl.origin}/api/classroom/callback`;
}

export function startAuthorization(request: NextRequest, response: NextResponse, email: string) {
  const config = classroomConfig();
  if (!config) return null;
  const state = randomBytes(24).toString('base64url');
  response.cookies.set(STATE_COOKIE, state, { ...cookieBase(request), maxAge: 600 });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri(request),
    response_type: 'code',
    scope: CLASSROOM_SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    login_hint: email,
    state,
  }).toString();
  return url;
}

export function stateMatches(request: NextRequest, state: string | null) {
  const expected = request.cookies.get(STATE_COOKIE)?.value;
  if (!expected || !state || expected.length !== state.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(state));
}

async function tokenRequest(body: Record<string, string>) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  return readGoogleToken(response);
}

/** Exchanges the authorization code and stores the tokens for this user. */
export async function finishAuthorization(request: NextRequest, response: NextResponse, code: string, userId: string) {
  const config = classroomConfig();
  if (!config) return false;
  const token = await tokenRequest({ code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: redirectUri(request), grant_type: 'authorization_code' }).catch(() => null);
  response.cookies.delete(STATE_COOKIE);
  if (!token) return false;
  const tokens: Tokens = { uid: userId, refresh: token.refresh_token ?? null, access: token.access_token, exp: Date.now() + (token.expires_in - 60) * 1000 };
  response.cookies.set(TOKEN_COOKIE, seal(tokens, config.key), { ...cookieBase(request), maxAge: 60 * 60 * 24 * 180 });
  return true;
}

export function hasClassroomCookie(request: NextRequest) {
  return Boolean(request.cookies.get(TOKEN_COOKIE)?.value);
}

export async function disconnect(request: NextRequest, response: NextResponse) {
  const config = classroomConfig();
  const tokens = config ? open<Tokens>(request.cookies.get(TOKEN_COOKIE)?.value, config.key) : null;
  response.cookies.delete(TOKEN_COOKIE);
  const token = tokens?.refresh ?? tokens?.access;
  if (token) {
    await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }), signal: AbortSignal.timeout(5000) }).catch(() => undefined);
  }
}

export type ClassroomWork = {
  id: string;
  course: string;
  title: string;
  due: string | null;
  link: string;
  state: 'done' | 'missing' | 'open';
  type: string;
};
export type ClassroomAnnouncement = { id: string; course: string; text: string; at: string; link: string };
export type ClassroomCourse = { id: string; name: string; section: string | null; link: string };

type Loaded =
  | { status: 'unconfigured' | 'disconnected' | 'expired' }
  | { status: 'ok'; courses: ClassroomCourse[]; work: ClassroomWork[]; announcements: ClassroomAnnouncement[] }
  | { status: 'error' };

/**
 * Courses, everything the student still has to turn in (overdue work from
 * the whole term first; see lib/classroom/leftover.mjs), recently turned-in
 * work, and recent announcements. Refreshes the access token when needed and re-seals it.
 */
type Get = <T>(path: string, optionalStatuses?: number[]) => Promise<T | null>;

/** The student's own Classroom API access: their sealed token, refreshed and re-sealed when needed. */
async function classroomSession(request: NextRequest, response: NextResponse, userId: string): Promise<{ status: 'unconfigured' | 'disconnected' | 'expired' } | { status: 'ok'; get: Get }> {
  const config = classroomConfig();
  if (!config) return { status: 'unconfigured' };
  let tokens = open<Tokens>(request.cookies.get(TOKEN_COOKIE)?.value, config.key);
  if (!tokens || tokens.uid !== userId) return { status: 'disconnected' };

  if (Date.now() >= tokens.exp) {
    if (!tokens.refresh) return { status: 'expired' };
    const fresh = await tokenRequest({ refresh_token: tokens.refresh, client_id: config.clientId, client_secret: config.clientSecret, grant_type: 'refresh_token' });
    if (!fresh) return { status: 'expired' };
    tokens = { ...tokens, access: fresh.access_token, exp: Date.now() + (fresh.expires_in - 60) * 1000 };
    response.cookies.set(TOKEN_COOKIE, seal(tokens, config.key), { ...cookieBase(request), maxAge: 60 * 60 * 24 * 180 });
  }

  const get = async <T,>(path: string, optionalStatuses: number[] = []): Promise<T | null> => {
    const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${tokens.access}` }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
    return readClassroomResponse<T>(res, optionalStatuses);
  };
  return { status: 'ok', get };
}

export async function loadClassroom(request: NextRequest, response: NextResponse, userId: string): Promise<Loaded> {
  try {
    const session = await classroomSession(request, response, userId);
    if (session.status !== 'ok') return session;
    const { get } = session;
    // Every active class (teachers rarely archive old ones), up to MAX_COURSES.
    type RawCourse = { id: string; name: string; section?: string; alternateLink: string };
    const raw: RawCourse[] = [];
    let pageToken = '';
    do {
      const page = await get<{ courses?: RawCourse[]; nextPageToken?: string }>(`/courses?studentId=me&courseStates=ACTIVE&pageSize=50${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`);
      if (!page) return { status: 'error' };
      raw.push(...(page.courses ?? []));
      pageToken = page.nextPageToken ?? '';
    } while (pageToken && raw.length < MAX_COURSES);
    const courses = raw.slice(0, MAX_COURSES).map(c => ({ id: c.id, name: c.name, section: c.section ?? null, link: c.alternateLink }));
    const now = Date.now();
    // A few classes at a time, so a student with many classes doesn't burst Google's per-user quota.
    const per = await inBatches(courses, 6, async course => {
      const [work, subs, notes] = await Promise.all([
        get<{ courseWork?: { id: string; title: string; dueDate?: { year: number; month: number; day: number }; dueTime?: { hours?: number; minutes?: number }; alternateLink: string; workType?: string; creationTime?: string }[] }>(`/courses/${encodeURIComponent(course.id)}/courseWork?orderBy=updateTime%20desc&pageSize=60`),
        get<{ studentSubmissions?: { courseWorkId: string; state?: string; late?: boolean }[] }>(`/courses/${encodeURIComponent(course.id)}/courseWork/-/studentSubmissions?userId=me&pageSize=100`),
        get<{ announcements?: { id: string; text?: string; updateTime: string; alternateLink: string }[] }>(`/courses/${encodeURIComponent(course.id)}/announcements?pageSize=3`),
      ]);
      const items: ClassroomWork[] = classifyWork(course.name, work?.courseWork, subs?.studentSubmissions, now);
      const announcements: ClassroomAnnouncement[] = (notes?.announcements ?? []).map(a => ({ id: a.id, course: course.name, text: (a.text ?? '').slice(0, 280), at: a.updateTime, link: a.alternateLink }));
      return { items, announcements };
    });
    return {
      status: 'ok',
      courses,
      work: sortWork(per.flatMap(p => p.items)),
      announcements: per.flatMap(p => p.announcements).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6),
    };
  } catch (error) {
    return error instanceof Error && error.message === 'UNAUTHORIZED' ? { status: 'expired' } : { status: 'error' };
  }
}

export type MaterialAttachment = { title: string; link: string };
export type MaterialItem = { id: string; kind: 'work' | 'material' | 'announcement'; title: string; text: string; link: string; at: string; attachments: MaterialAttachment[] };
type RawAttachment = { driveFile?: { driveFile?: { title?: string; alternateLink?: string } }; link?: { title?: string; url?: string }; youtubeVideo?: { title?: string; alternateLink?: string }; form?: { title?: string; formUrl?: string } };

const attachmentsOf = (list: RawAttachment[] | undefined): MaterialAttachment[] =>
  (list ?? []).flatMap(a => {
    const item = a.driveFile?.driveFile ? { title: a.driveFile.driveFile.title, link: a.driveFile.driveFile.alternateLink }
      : a.link ? { title: a.link.title ?? a.link.url, link: a.link.url }
      : a.youtubeVideo ? { title: a.youtubeVideo.title, link: a.youtubeVideo.alternateLink }
      : a.form ? { title: a.form.title, link: a.form.formUrl } : null;
    return item?.link && /^https:\/\//.test(item.link) ? [{ title: (item.title ?? 'Attachment').slice(0, 160), link: item.link }] : [];
  }).slice(0, 10);

/**
 * The text a teacher posted in one of the student's own courses: assignment
 * and tutorial instructions, posted materials (when the student granted that
 * scope) and announcements, with the names and links of attached files. File
 * contents on Drive are not read. Only courses the student is enrolled in.
 */
export async function loadCourseMaterial(request: NextRequest, response: NextResponse, userId: string, courseId: string): Promise<{ status: 'unconfigured' | 'disconnected' | 'expired' | 'error' | 'not-found' } | { status: 'ok'; course: string; items: MaterialItem[]; materialsReadable: boolean }> {
  try {
    const session = await classroomSession(request, response, userId);
    if (session.status !== 'ok') return session;
    const { get } = session;
    const course = await get<{ id: string; name: string }>(`/courses/${encodeURIComponent(courseId)}`, [403, 404]);
    if (!course) return { status: 'not-found' };
    const id = encodeURIComponent(course.id);
    const [work, materials, notes] = await Promise.all([
      get<{ courseWork?: { id: string; title?: string; description?: string; alternateLink: string; creationTime?: string; materials?: RawAttachment[] }[] }>(`/courses/${id}/courseWork?orderBy=updateTime%20desc&pageSize=60`),
      get<{ courseWorkMaterial?: { id: string; title?: string; description?: string; alternateLink: string; creationTime?: string; materials?: RawAttachment[] }[] }>(`/courses/${id}/courseWorkMaterials?pageSize=60`, [403]),
      get<{ announcements?: { id: string; text?: string; alternateLink: string; updateTime: string; materials?: RawAttachment[] }[] }>(`/courses/${id}/announcements?pageSize=30`),
    ]);
    const items: MaterialItem[] = [
      ...(work?.courseWork ?? []).map(w => ({ id: `w:${w.id}`, kind: 'work' as const, title: (w.title ?? 'Assignment').slice(0, 200), text: (w.description ?? '').slice(0, 12_000), link: w.alternateLink, at: w.creationTime ?? '', attachments: attachmentsOf(w.materials) })),
      ...(materials?.courseWorkMaterial ?? []).map(m => ({ id: `m:${m.id}`, kind: 'material' as const, title: (m.title ?? 'Material').slice(0, 200), text: (m.description ?? '').slice(0, 12_000), link: m.alternateLink, at: m.creationTime ?? '', attachments: attachmentsOf(m.materials) })),
      ...(notes?.announcements ?? []).map(a => ({ id: `a:${a.id}`, kind: 'announcement' as const, title: (a.text ?? '').split('\n')[0].slice(0, 120) || 'Announcement', text: (a.text ?? '').slice(0, 12_000), link: a.alternateLink, at: a.updateTime, attachments: attachmentsOf(a.materials) })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    return { status: 'ok', course: course.name, items, materialsReadable: materials !== null };
  } catch (error) {
    return error instanceof Error && error.message === 'UNAUTHORIZED' ? { status: 'expired' } : { status: 'error' };
  }
}
