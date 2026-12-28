'use strict';
/**
 * Loaded into the server under test with `node --require`. Stands in for the
 * two outside services the journeys need (the sign-in service and Google
 * Drive) and answers every other outside request with an outage, so the run is repeatable
 * and never touches a real account. The app itself has no test mode.
 */
const { createHash, randomUUID } = require('node:crypto');

const AUTH_HOST = 'auth.e2e.test';
const CODE = '424242';
const TOKEN_COOKIE = '__Secure-neon-auth.session_token';
const sessions = new Map();

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const cookieOf = headers => new Headers(headers).get('cookie')?.match(new RegExp(`${TOKEN_COOKIE.replace(/\./g, '\\.')}=([^;]+)`))?.[1];

function startSession(email, name = '') {
  const now = new Date().toISOString();
  const user = { id: `e2e-${createHash('sha256').update(email).digest('hex').slice(0, 40)}`, email, emailVerified: true, name, image: null, createdAt: now, updatedAt: now };
  const token = randomUUID();
  const session = { id: randomUUID(), userId: user.id, token, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString(), createdAt: now, updatedAt: now, ipAddress: '', userAgent: '' };
  sessions.set(token, { session, user });
  return json({ token, user }, 200, { 'set-cookie': `${TOKEN_COOKIE}=${token}; Max-Age=604800; Path=/; HttpOnly; Secure; SameSite=Lax` });
}

/** Google's answer to a sign-in code. The journey packs what Google would know about the attempt into the code. */
function signInToken(form) {
  const attempt = JSON.parse(Buffer.from(form.get('code').slice('signin-'.length), 'base64url').toString());
  if (createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url') !== attempt.challenge) return json({ error: 'invalid_grant' }, 400);
  const claims = { iss: 'https://accounts.google.com', aud: form.get('client_id'), exp: Math.floor(Date.now() / 1000) + 3600, email_verified: true, email: attempt.email, name: attempt.name, nonce: attempt.nonce };
  return json({ access_token: 'unused', expires_in: 3600, id_token: `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s` });
}

function auth(url, method, headers, body) {
  const path = url.pathname.replace(/^\/neondb\/auth/, '');
  const id = cookieOf(headers);
  if (path === '/email-otp/send-verification-otp' && method === 'POST') return json({ success: true });
  if (path === '/sign-in/email-otp' && method === 'POST') {
    const { email, otp } = JSON.parse(body);
    if (otp !== CODE) return json({ code: 'INVALID_OTP', message: 'Invalid OTP' }, 400);
    return startSession(email);
  }
  // Like the real service: only this site may ask, and only with a Google token made for its client.
  if (path === '/sign-in/social' && method === 'POST') {
    const { provider, idToken } = JSON.parse(body);
    // Starting a sign-in answers with Neon's own address, which then points at Google and names the client.
    if (!idToken) return json({ url: `${url.origin}/neondb/auth/sign-in/social/init?token=e2e`, redirect: false });
    if (!/^http:\/\/localhost:\d+$/.test(new Headers(headers).get('origin') ?? '')) return json({ code: 'INVALID_ORIGIN' }, 403);
    const claims = JSON.parse(Buffer.from(idToken.token.split('.')[1], 'base64url').toString());
    if (provider !== 'google' || claims.aud !== 'e2e-signin-client') return json({ code: 'INVALID_TOKEN' }, 401);
    return startSession(claims.email, claims.name);
  }
  if (path === '/sign-in/social/init') return new Response(null, { status: 302, headers: { location: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=e2e-signin-client' } });
  if (path === '/get-session') return json(sessions.get(id) ?? null);
  if (path === '/sign-out') {
    sessions.delete(id);
    return json({ success: true }, 200, { 'set-cookie': `${TOKEN_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax` });
  }
  if (path === '/revoke-sessions') {
    const mine = sessions.get(id)?.user.id;
    for (const [token, entry] of sessions) if (entry.user.id === mine) sessions.delete(token);
    return json({ status: true });
  }
  return json({ message: 'Not found' }, 404);
}

/* A small Drive: folders are arrays, files are leaves. */
const FOLDER = 'application/vnd.google-apps.folder';
const PDF = 'application/pdf';
const drive = new Map();
let removed = new Set();
const node = (id, name, mimeType, parent, extra = {}) => drive.set(id, { id, name, mimeType, parent, createdTime: '2026-07-01T10:00:00.000Z', modifiedTime: '2026-07-01T10:00:00.000Z', trashed: false, permissionIds: ['owner'], capabilities: { canDownload: true }, ...extra });
node('fldVault000001', 'E2E Study Material', FOLDER, 'root');
node('fldPrivate0001', 'E2E Personal', FOLDER, 'root');
node('fldSem3000001', 'Semester 3', FOLDER, 'fldVault000001');
node('fldDs00000001', 'Data Structures (15B11CI311)', FOLDER, 'fldSem3000001');
node('fldDsNotes001', 'Notes', FOLDER, 'fldDs00000001');
node('fldDsPyq00001', 'PYQ', FOLDER, 'fldDs00000001');
node('fldMisc000001', 'Misc', FOLDER, 'fldVault000001');
node('filTreesNotes1', 'E2E Trees and Graphs.pdf', PDF, 'fldDsNotes001', { size: '4096' });
node('filLinkedList1', 'E2E Linked Lists.pdf', PDF, 'fldDsNotes001', { size: '4096', permissionIds: ['owner', 'anyoneWithLink'] });
node('filT2Paper2024', 'E2E DS T2 2024.pdf', PDF, 'fldDsPyq00001', { size: '4096' });
node('filEndSem2025', 'E2E DS End Sem 2025.pdf', PDF, 'fldDsPyq00001', { size: '4096' });
node('filUnknown001', 'E2E scan 0042.pdf', PDF, 'fldMisc000001', { size: '4096' });
node('filDiary00001', 'E2E Private diary.pdf', PDF, 'fldPrivate0001', { size: '4096' });

const pdf = text => {
  const stream = `BT /F1 24 Tf 60 700 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let out = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => { const at = out.length; out += `${index + 1} 0 obj\n${object}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${offsets.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
};

function google(url, headers) {
  if (url.hostname === 'oauth2.googleapis.com') {
    if (url.pathname === '/revoke') return json({});
    return json({ access_token: 'e2e-access', refresh_token: 'e2e-refresh', expires_in: 3600, scope: 'https://www.googleapis.com/auth/drive.readonly' });
  }
  if (new Headers(headers).get('authorization') !== 'Bearer e2e-access') return json({ error: { status: 'UNAUTHENTICATED' } }, 401);
  const path = url.pathname.replace('/drive/v3', '');
  if (path === '/about') return json({ user: { emailAddress: 'e2e-library@example.com' } });
  if (path === '/files') {
    const q = url.searchParams.get('q');
    const parent = q.match(/^'([^']+)' in parents/)?.[1];
    const files = [...drive.values()].filter(file => file.parent === parent && !removed.has(file.id) && (!q.includes('mimeType =') || file.mimeType === FOLDER));
    return json({ files });
  }
  const file = drive.get(path.match(/^\/files\/([^/]+)$/)?.[1]);
  if (!file || removed.has(file.id)) return json({ error: { errors: [{ reason: 'notFound' }] } }, 404);
  if (url.searchParams.get('alt') !== 'media') return json(file);
  const bytes = pdf(file.name);
  const range = new Headers(headers).get('range')?.match(/^bytes=(\d+)-(\d*)$/);
  if (!range) return new Response(bytes, { headers: { 'content-type': file.mimeType, 'content-length': String(bytes.length), 'accept-ranges': 'bytes' } });
  const from = Number(range[1]);
  const to = Math.min(range[2] ? Number(range[2]) : bytes.length - 1, bytes.length - 1);
  return new Response(bytes.subarray(from, to + 1), { status: 206, headers: { 'content-type': file.mimeType, 'content-length': String(to - from + 1), 'content-range': `bytes ${from}-${to}/${bytes.length}`, 'accept-ranges': 'bytes' } });
}

const realFetch = globalThis.fetch;
globalThis.fetch = async function e2eFetch(input, init = {}) {
  const request = input instanceof Request ? input : null;
  const url = new URL(request ? request.url : String(input));
  const method = (init.method ?? request?.method ?? 'GET').toUpperCase();
  const headers = init.headers ?? request?.headers;
  if (url.hostname === AUTH_HOST) return auth(url, method, headers, init.body ? await new Response(init.body).text() : request ? await request.text() : '');
  if (url.hostname === 'oauth2.googleapis.com' && url.pathname === '/token') {
    const form = new URLSearchParams(String(init.body));
    if (form.get('code')?.startsWith('signin-')) return signInToken(form);
  }
  if (url.hostname === 'oauth2.googleapis.com' || (url.hostname === 'www.googleapis.com' && url.pathname.startsWith('/drive/v3'))) return google(url, headers);
  if (['127.0.0.1', 'localhost'].includes(url.hostname)) return realFetch(input, init);
  if (url.hostname === 'api.open-meteo.com') return json({ current: { time: '2026-01-15T12:00', temperature_2m: 18, weather_code: 0, cloud_cover: 5, is_day: 1, visibility: 9000, precipitation: 0, wind_speed_10m: 6 }, daily: { sunrise: ['2026-01-15T07:15'], sunset: ['2026-01-15T17:45'] } });
  if (url.hostname === 'raw.githubusercontent.com') return json({ schemaVersion: 1, resources: [] });
  return json({ error: 'Outside services are off during the end-to-end run.' }, 503);
};

// Lets a journey delete a Drive file part-way through: GET /remove/<file id>, then /restore.
if (process.env.E2E_CONTROL_PORT) {
  require('node:http').createServer((request, response) => {
    const [, action, id] = request.url.split('/');
    if (action === 'remove') removed.add(id);
    if (action === 'restore') removed = new Set();
    response.end('ok');
  }).listen(Number(process.env.E2E_CONTROL_PORT), '127.0.0.1');
}
