/**
 * JIIT student portal wire protocol, written for JIIT Toppers.
 *
 * The portal wraps request payloads in AES-128-CBC using a key derived from
 * the current IST calendar date. This is transport obfuscation the portal's
 * own web app performs; it is not a security boundary, and nothing here
 * weakens the portal's authentication: the student still signs in with their
 * own enrollment number, password and the portal's own captcha.
 *
 * Pure functions only (WebCrypto via globalThis.crypto), so the same code is
 * testable in Node and usable in route handlers.
 */

export const PORTAL_API = 'https://webportal.jiit.ac.in:6011/StudentPortalAPI';

const IST_OFFSET_MS = 330 * 60 * 1000;
const IV = new TextEncoder().encode('dcek9wb8frty1pnm');
const ALPHANUMERIC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Calendar parts of `date` in India Standard Time, independent of the host timezone. */
export function istParts(date = new Date()) {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return { day: ist.getUTCDate(), month: ist.getUTCMonth() + 1, year: ist.getUTCFullYear(), weekday: ist.getUTCDay() };
}

/** Day/month/year digits interleaved with the weekday, as the portal expects. */
export function dateSequence(date = new Date()) {
  const { day, month, year, weekday } = istParts(date);
  const d = String(day).padStart(2, '0');
  const m = String(month).padStart(2, '0');
  const y = String(year).slice(2);
  return d[0] + m[0] + y[0] + String(weekday) + d[1] + m[1] + y[1];
}

function randomChars(length) {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(length));
  let out = '';
  for (const byte of bytes) out += ALPHANUMERIC[byte % ALPHANUMERIC.length];
  return out;
}

function toBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text) {
  return Uint8Array.from(atob(text), character => character.charCodeAt(0));
}

async function dailyKey(date) {
  const raw = new TextEncoder().encode(`qa8y${dateSequence(date)}ty1pn`);
  return globalThis.crypto.subtle.importKey('raw', raw, { name: 'AES-CBC' }, false, ['encrypt', 'decrypt']);
}

export async function encryptBytes(bytes, date = new Date()) {
  const key = await dailyKey(date);
  return new Uint8Array(await globalThis.crypto.subtle.encrypt({ name: 'AES-CBC', iv: IV }, key, bytes));
}

export async function decryptBytes(bytes, date = new Date()) {
  const key = await dailyKey(date);
  return new Uint8Array(await globalThis.crypto.subtle.decrypt({ name: 'AES-CBC', iv: IV }, key, bytes));
}

/** JSON → encrypted base64, the body format of most portal POSTs. */
export async function sealPayload(value, date = new Date()) {
  return toBase64(await encryptBytes(new TextEncoder().encode(JSON.stringify(value)), date));
}

export async function openPayload(text, date = new Date()) {
  return JSON.parse(new TextDecoder().decode(await decryptBytes(fromBase64(text), date)));
}

/** Per-request `LocalName` header value. */
export async function localName(date = new Date()) {
  const plain = randomChars(4) + dateSequence(date) + randomChars(5);
  return toBase64(await encryptBytes(new TextEncoder().encode(plain), date));
}

/** Expiry encoded in the portal's JWT, or null if it cannot be read. */
export function tokenExpiry(token) {
  try {
    const part = String(token).split('.')[1];
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json.exp === 'number' ? new Date(json.exp * 1000) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Normalisers. Portal field names are inconsistent, so every reader is
// tolerant: missing values become null rather than throwing.
// ---------------------------------------------------------------------------

const num = value => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
};

const text = value => (typeof value === 'string' ? value.trim() : value === null || value === undefined ? '' : String(value).trim());

/** "DATA STRUCTURES(15B11CI311)" → { name: 'Data Structures', code: '15B11CI311' } */
export function splitSubject(raw) {
  const value = text(raw);
  const match = value.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  const name = (match ? match[1] : value).trim();
  const code = match ? match[2].trim() : '';
  const titled = name === name.toUpperCase()
    ? name.toLowerCase().replace(/\b([a-z])/g, letter => letter.toUpperCase()).replace(/\b(And|Of|In|For|To|The|With)\b/g, word => word.toLowerCase())
    : name;
  return { name: titled || value || 'Subject', code };
}

export function normalizeSession(regdata) {
  const institute = Array.isArray(regdata?.institutelist) ? regdata.institutelist[0] : null;
  const token = text(regdata?.token);
  if (!token || !institute) return null;
  const expiry = tokenExpiry(token);
  return {
    token,
    expiresAt: expiry ? expiry.toISOString() : null,
    instituteId: text(institute.value),
    instituteLabel: text(institute.label),
    memberId: text(regdata.memberid),
    clientId: text(regdata.clientid),
    memberType: text(regdata.membertype),
    name: text(regdata.name),
    enrollmentNo: text(regdata.enrollmentno),
  };
}

export function normalizeAttendanceMeta(response) {
  const headers = Array.isArray(response?.headerlist) ? response.headerlist : [];
  const semesters = Array.isArray(response?.semlist) ? response.semlist : [];
  return {
    styNumber: headers[0] ? text(headers[0].stynumber) : '',
    semesters: semesters
      .map(item => ({ id: text(item.registrationid), code: text(item.registrationcode) }))
      .filter(item => item.id && item.code),
  };
}

const COMPONENTS = [
  ['L', 'Lecture'],
  ['T', 'Tutorial'],
  ['P', 'Practical'],
];

export function normalizeAttendance(response) {
  const rows = Array.isArray(response?.studentattendancelist) ? response.studentattendancelist : [];
  return rows.map(row => {
    const { name, code } = splitSubject(row.subjectcode ?? row.subjectdesc);
    const components = COMPONENTS.map(([key, label]) => {
      const held = num(row[`${key}totalclass`]);
      const attended = num(row[`${key}totalpres`]);
      const percentage = num(row[`${key}percentage`]);
      return { key, label, held, attended, percentage };
    }).filter(component => component.held !== null || component.percentage !== null);
    const withCounts = components.filter(component => component.held !== null && component.attended !== null);
    const held = withCounts.length ? withCounts.reduce((sum, component) => sum + component.held, 0) : null;
    const attended = withCounts.length ? withCounts.reduce((sum, component) => sum + component.attended, 0) : null;
    const reported = num(row.LTpercantage ?? row.LTpercentage ?? row.ltpercentage);
    const percentage = reported ?? (held ? (attended / held) * 100 : components[0]?.percentage ?? null);
    return { subjectId: text(row.subjectid), code: code || text(row.individualsubjectcode), name, held, attended, percentage, components };
  });
}

/** The lecture, tutorial and practical ids of one attendance row, as JIIT's detail view sends them. */
export function subjectComponentIds(row) {
  return ['L', 'T', 'P'].map(key => text(row?.[`${key}subjectcomponentid`])).filter(Boolean);
}

/**
 * response.studentAttdsummarylist (one entry per class) → { held, attended },
 * or null when JIIT sent no classes.
 */
export function countClasses(response) {
  const list = Array.isArray(response?.studentAttdsummarylist) ? response.studentAttdsummarylist : [];
  const marked = list.filter(item => /^(present|absent)$/i.test(text(item?.present)));
  if (!marked.length) return null;
  return { held: marked.length, attended: marked.filter(item => /^present$/i.test(text(item.present))).length };
}

export function normalizeExamSemesters(response) {
  const list = response?.semesterCodeinfo?.semestercode;
  return (Array.isArray(list) ? list : [])
    .map(item => ({ id: text(item.registrationid), code: text(item.registrationcode) }))
    .filter(item => item.id);
}

export function normalizeExamEvents(response) {
  const list = response?.eventcode?.examevent;
  return (Array.isArray(list) ? list : [])
    .map(item => ({ id: text(item.exameventid), code: text(item.exameventcode), name: text(item.exameventdesc) || text(item.exameventcode), registrationId: text(item.registrationid), from: text(item.eventfrom) }))
    .filter(item => item.id);
}

/** dd/mm/yyyy (optionally followed by anything) → yyyy-mm-dd, or null. */
export function parsePortalDate(value) {
  const match = text(value).match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (!match) return null;
  const [, d, m, y] = match;
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  return Number.isNaN(new Date(`${iso}T00:00:00Z`).getTime()) ? null : iso;
}

export function normalizeExamSchedule(response) {
  const list = Array.isArray(response?.subjectinfo) ? response.subjectinfo : Array.isArray(response) ? response : [];
  return list.map(item => {
    const { name, code } = splitSubject(item.subjectdesc ?? item.subjectcode);
    const times = `${text(item.datetimeupto)} ${text(item.datetimefrom)}`.match(/\d{1,2}:\d{2}\s*(?:AM|PM)?/gi) ?? [];
    return {
      name,
      code,
      date: parsePortalDate(item.datetime) ?? parsePortalDate(item.datetimeupto),
      start: times[0] ?? null,
      end: times[1] ?? null,
      room: text(item.roomcode) || null,
      seat: text(item.seatno) || null,
      rawWhen: [text(item.datetime), text(item.datetimeupto)].filter(Boolean).join(' · '),
    };
  });
}

export function normalizeSgpa(response) {
  const list = response?.semesterList ?? response?.semesterlist ?? [];
  return (Array.isArray(list) ? list : [])
    .map(item => ({
      semester: num(item.stynumber),
      sgpa: num(item.sgpa),
      cgpa: num(item.cgpa),
      credits: num(item.totalcoursecredit ?? item.totalcredits),
      earnedCredits: num(item.totalearnedcredit ?? item.earnedcredit),
    }))
    .filter(item => item.semester !== null)
    .sort((a, b) => a.semester - b.semester);
}

/** Portal error envelope → a short, safe message (never includes request data). */
export function portalErrorMessage(body) {
  const errors = body?.status?.errors;
  const first = Array.isArray(errors) ? errors.find(item => typeof item === 'string') : null;
  const message = first ?? (typeof body?.status === 'string' ? body.status : null);
  return message ? message.replace(/\s+/g, ' ').slice(0, 160) : null;
}

// ---------------------------------------------------------------------------
// Registrations, grade card, subjects & faculty, fees and hostel.
// Field names come from the portal's own web client; anything missing becomes
// null so a renamed field degrades to "—" instead of breaking the page.
// ---------------------------------------------------------------------------

const pick = (item, ...keys) => {
  for (const key of keys) if (item?.[key] !== undefined && item?.[key] !== null && item?.[key] !== '') return item[key];
  return null;
};

/** response.registrations (or registrationcodelist) → [{ id, code }] newest first. */
export function normalizeRegistrations(response) {
  const list = Array.isArray(response?.registrations) ? response.registrations : Array.isArray(response?.registrationcodelist) ? response.registrationcodelist : [];
  const seen = new Set();
  return list
    .map(item => ({ id: text(item.registrationid), code: text(item.registrationcode) }))
    .filter(item => item.id && !seen.has(item.id) && seen.add(item.id))
    .sort((a, b) => b.code.localeCompare(a.code));
}

/** response.gradecard → subject rows with grade, grade point and credits. */
export function normalizeGradeCard(response) {
  const list = Array.isArray(response?.gradecard) ? response.gradecard : [];
  const subjects = list.map(item => {
    const split = splitSubject(pick(item, 'subjectdesc', 'subjectname') ?? '');
    return {
      code: text(pick(item, 'subjectcode')) || split.code,
      name: split.name,
      grade: text(pick(item, 'grade')) || null,
      gradePoint: num(pick(item, 'gradepoint', 'pointsecured')),
      credits: num(pick(item, 'coursecreditpoint', 'earnedcredit', 'credits')),
    };
  }).filter(row => row.name || row.code);
  return { subjects };
}

/** response.registrations of /reqsubfaculty/getfaculties → subjects with their teachers. */
export function normalizeFaculties(response) {
  const list = Array.isArray(response?.registrations) ? response.registrations : [];
  const bySubject = new Map();
  for (const item of list) {
    const code = text(item.subjectcode);
    const name = splitSubject(item.subjectdesc).name;
    const key = code || name;
    if (!key) continue;
    const entry = bySubject.get(key) ?? { code, name, credits: num(item.credits), teachers: [] };
    const teacher = text(item.employeename);
    const component = text(item.subjectcomponentcode);
    if (teacher && !entry.teachers.some(t => t.name === teacher && t.component === component)) entry.teachers.push({ name: teacher, component });
    bySubject.set(key, entry);
  }
  return { totalCredits: num(response?.totalcreditpoints), subjects: [...bySubject.values()] };
}

/** response.feesummarydata → per-head rows plus totals. Amounts are rupees. */
export function normalizeFeeSummary(response) {
  // JIIT has sent the per-semester rows as feesummarydata and, now, as feeHeads.
  const list = [response?.feesummarydata, response?.feeHeads].find(Array.isArray) ?? [];
  const rows = list.map(item => ({
    semester: text(pick(item, 'semestercode', 'registrationcode', 'semester')) || (text(pick(item, 'stynumber')) ? `Semester ${text(pick(item, 'stynumber'))}` : ''),
    academicYear: text(pick(item, 'academicyear')),
    head: text(pick(item, 'feeheaddesc', 'feehead', 'stytypedesc')) || 'Fee',
    amount: num(pick(item, 'feeamount', 'totalfee')),
    received: num(pick(item, 'receiveamount')),
    due: num(pick(item, 'dueamount')),
  }));
  const sum = key => rows.reduce((total, row) => total + (row[key] ?? 0), 0);
  return { rows, totals: { amount: sum('amount'), received: sum('received'), due: sum('due') } };
}

/** response.presenthosteldetail → the current room, or null when not a hosteller. */
export function normalizeHostel(response) {
  const detail = response?.presenthosteldetail;
  if (!detail || typeof detail !== 'object') return null;
  const hostel = text(detail.hosteldescription);
  if (!hostel) return null;
  return {
    hostel,
    type: text(detail.hosteltypedesc) || null,
    floor: text(detail.floor) || null,
    room: text(detail.roomdesc) || null,
    bed: text(detail.bedno) || null,
    allottedOn: parsePortalDate(text(detail.dateofallotment)),
    from: parsePortalDate(text(detail.allotedfromdate)),
    until: parsePortalDate(text(detail.allotedtilldate)),
  };
}

/** Semesters that have exam marks published. */
export function normalizeMarksSemesters(response) {
  const list = Array.isArray(response?.semestercode) ? response.semestercode : [];
  return list
    .map(item => ({ id: text(item.registrationid), code: text(item.registrationcode) || text(item.registrationdesc) }))
    .filter(item => item.id);
}

const firstKey = (item, pattern) => Object.keys(item ?? {}).find(key => pattern.test(key));

/**
 * Marks per subject and exam (T1, T2, T3...). Field names vary between portal
 * releases, so they are matched by pattern rather than exact name.
 */
export function normalizeExamMarks(response) {
  const list = Array.isArray(response?.viewmarksbystudent) ? response.viewmarksbystudent : [];
  const rows = list.map(item => {
    const subjectKey = firstKey(item, /^subject(desc|name)$/i) ?? firstKey(item, /subject/i);
    const eventKey = firstKey(item, /^(examevent|event|exam)(desc|code|name)$/i) ?? firstKey(item, /event/i);
    const obtainedKey = firstKey(item, /^(obtained|marksobtained|obtainedmarks|marks)$/i) ?? firstKey(item, /^(?!.*weight).*obtain/i);
    const fullKey = firstKey(item, /^(full|max|total)marks?$/i) ?? firstKey(item, /^(?!.*weight).*(full|max)/i);
    const split = splitSubject(text(subjectKey ? item[subjectKey] : ''));
    return {
      code: text(item.subjectcode) || split.code,
      subject: split.name || text(item.subjectcode),
      exam: text(eventKey ? item[eventKey] : ''),
      obtained: num(obtainedKey ? item[obtainedKey] : null),
      full: num(fullKey ? item[fullKey] : null),
    };
  }).filter(row => row.subject);
  return { rows };
}
