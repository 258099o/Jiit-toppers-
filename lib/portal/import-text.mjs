import { splitSubject } from './protocol.mjs';

/**
 * Reads a page of JIIT's student portal that a student copied and pasted, or
 * the text of a portal PDF (see import-pdf.mjs). Runs in the browser only.
 *
 * Everything hangs on the table's own column headings: a number is only used
 * when its heading says what it is, and a row only when every cell fits its
 * column. Anything else is refused with what to do next, never guessed.
 */

export const MAX_TEXT = 200_000;
const MAX_ROWS = 80;

export const KIND_LABELS = { attendance: 'attendance', marks: 'marks', exams: 'datesheet', results: 'results' };

const EXAM_NAME = /^(t ?[1-3]|test ?[1-3]|p ?[1-2]|mid ?(term|sem)|end ?(term|sem)|ta|viva)\b/;

/** What a column heading means, or null when it is not one we know. */
function columnOf(cell) {
  const raw = cell.trim();
  if (!raw || raw.length > 70) return null;
  if (raw === '#') return 'serial';
  const h = raw.toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
  const is = pattern => pattern.test(h);
  if (is(/^(s|sr|sl|serial) ?(no|number)?$/)) return 'serial';
  if (is(/^sgpa\b/)) return 'sgpa';
  if (is(/^cgpa\b/)) return 'cgpa';
  if (is(/^(semester|sem|sty)( ?(no|number))?$/)) return 'semester';
  if (is(/earned.*credit/)) return 'earnedCredits';
  if (is(/credit/)) return 'credits';
  if (is(/^(subject|course) ?code$/)) return 'code';
  if (is(/^(subject|course)s?( ?(name|desc|description|title))?$/)) return 'subject';
  if (is(/^exam ?event( ?(name|desc|description|code))?$|^(exam|event)( name)?$/)) return 'exam';
  if (is(/weight/)) return null;
  if (is(/obtain|^marks$/)) return 'obtained';
  if (is(/^(full|max|maximum|total) ?marks?$|^out of$/)) return 'full';
  if (is(/lecture.*tutorial|^l ?t( |$)|^(overall |total )?(attendance|percentage)( ?(%|percentage))*$|^%$/)) return 'overall';
  if (is(/^(lecture|l)( ?(%|percentage))*$/)) return 'L';
  if (is(/^(tutorial|t)( ?(%|percentage))*$/)) return 'T';
  if (is(/^(practical|lab|p)( ?(%|percentage))*$/)) return 'P';
  if (is(/^(total )?(class|classes|lectures) ?(held|conducted)$|^(held|conducted|total class|total classes)$/)) return 'held';
  if (is(/^(total )?(class|classes|lectures) ?(attended|present)$|^(total )?(present|attended)$/)) return 'attended';
  if (is(/^(exam )?date\b/)) return 'date';
  if (is(/^(exam )?tim(e|ing)s?\b/)) return 'time';
  if (is(/^(room|venue)\b/)) return 'room';
  if (is(/^seat\b/)) return 'seat';
  if (is(EXAM_NAME)) return `exam:${raw.replace(/\(.*$/, '').trim().toUpperCase().slice(0, 20)}|${raw.match(/\((?:max\.? ?)?(\d+(?:\.\d+)?)\)/i)?.[1] ?? ''}`;
  return null;
}

/** The columns and kind of a heading row, or null when it is not clearly one of ours. */
export function headerOf(cells) {
  const columns = cells.map(columnOf);
  const known = columns.filter(Boolean);
  if (known.length < 2 || new Set(known).size !== known.length) return null;
  const has = key => known.includes(key);
  if (!has('subject') && has('code')) columns[columns.indexOf('code')] = 'subject';
  const subject = has('subject') || has('code');
  const kinds = [
    subject && (has('overall') || has('L') || has('T') || has('P') || (has('held') && has('attended'))) && 'attendance',
    subject && ((has('obtained') && has('exam')) || known.some(key => key.startsWith('exam:'))) && 'marks',
    subject && has('date') && 'exams',
    has('semester') && has('sgpa') && !subject && 'results',
  ].filter(Boolean);
  return kinds.length === 1 ? { kind: kinds[0], columns } : null;
}

class Unreadable extends Error {}
const BLANK = /^(?:|-+|–|—|n\/?a|nil)$/i;

function number(cell, max, { whole = false } = {}) {
  const value = (cell ?? '').trim();
  if (BLANK.test(value)) return null;
  if (!/^\d{1,4}(?:\.\d{1,4})?\s*%?$/.test(value)) throw new Unreadable();
  const parsed = Number.parseFloat(value);
  if (parsed > max || (whole && !Number.isInteger(parsed))) throw new Unreadable();
  return parsed;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** 05/02/2027, 5-2-2027 or 05-Feb-2027 → 2027-02-05. Impossible dates are null. */
export function readDate(value) {
  const match = String(value ?? '').match(/\b(\d{1,2})[/\-. ](\d{1,2}|[a-z]{3,9})[/\-. ,]+(20\d{2})\b/i);
  if (!match) return null;
  const month = /^\d/.test(match[2]) ? Number(match[2]) : MONTHS.indexOf(match[2].slice(0, 3).toLowerCase()) + 1;
  const iso = `${match[3]}-${String(month).padStart(2, '0')}-${match[1].padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

const short = (value, max) => (BLANK.test((value ?? '').trim()) ? null : value.trim().slice(0, max));

function subjectOf(row) {
  const { name, code } = splitSubject(row.subject ?? '');
  const ownCode = short(row.code, 24);
  if ((name.match(/[a-z]/gi) ?? []).length < 2 || name.length > 140) throw new Unreadable();
  return { name, code: (ownCode ?? code).slice(0, 24) };
}

/** One table row → one or more records. Throws Unreadable when any cell does not fit its column. */
function readRow(kind, columns, cells) {
  const row = {};
  columns.forEach((key, at) => { if (key) row[key] = cells[at] ?? ''; });
  if (row.serial !== undefined) number(row.serial.replace(/\.$/, ''), 999, { whole: true });

  if (kind === 'results') {
    const semester = number(row.semester, 12, { whole: true });
    const [sgpa, cgpa] = [number(row.sgpa, 10), number(row.cgpa, 10)];
    if (!semester || (sgpa === null && cgpa === null)) throw new Unreadable();
    return [{ semester, sgpa, cgpa, credits: number(row.credits, 400), earnedCredits: number(row.earnedCredits, 400) }];
  }

  const { name, code } = subjectOf(row);
  if (kind === 'attendance') {
    const held = number(row.held, 500, { whole: true });
    const attended = number(row.attended, 500, { whole: true });
    if (held !== null && attended !== null && attended > held) throw new Unreadable();
    const components = [['L', 'Lecture'], ['T', 'Tutorial'], ['P', 'Practical']]
      .map(([key, label]) => ({ key, label, held: null, attended: null, percentage: number(row[key], 100) }))
      .filter(part => part.percentage !== null);
    const counted = held && attended !== null ? (attended / held) * 100 : null;
    const stated = number(row.overall, 100);
    // The page contradicting itself means a cell landed in the wrong column.
    if (counted !== null && stated !== null && Math.abs(counted - stated) > 1.5) throw new Unreadable();
    return [{ subjectId: '', code, name, held, attended, percentage: stated ?? counted ?? components[0]?.percentage ?? null, components }];
  }
  if (kind === 'marks') {
    const absent = value => (/^(ab|absent)$/i.test((value ?? '').trim()) ? '' : value);
    const wide = Object.keys(row).filter(key => key.startsWith('exam:'));
    const list = wide.length
      ? wide.flatMap(key => {
        const [exam, full] = key.slice(5).split('|');
        const [got, outOf] = absent(row[key]).split('/');
        const obtained = number(got, 500);
        return obtained === null ? [] : [{ code, subject: name, exam, obtained, full: number(outOf ?? full, 500) }];
      })
      : [{ code, subject: name, exam: short(row.exam, 60), obtained: number(absent(row.obtained), 500), full: number(row.full, 500) }];
    if (list.some(item => !item.exam || (item.obtained !== null && item.full !== null && item.obtained > item.full))) throw new Unreadable();
    return list;
  }
  const date = readDate(row.date);
  if (!date) throw new Unreadable();
  const times = `${row.date} ${row.time ?? ''}`.match(/\d{1,2}:\d{2}\s*(?:AM|PM)?/gi) ?? [];
  return [{ name, code, date, start: times[0]?.trim() ?? null, end: times[1]?.trim() ?? null, room: short(row.room, 40), seat: short(row.seat, 20), rawWhen: `${row.date} ${row.time ?? ''}`.trim().slice(0, 80) }];
}

function tryRow(kind, columns, cells) {
  try { return readRow(kind, columns, cells); } catch (error) {
    if (error instanceof Unreadable) return null;
    throw error;
  }
}

/** Cells of one line. Tabs and | keep blank cells in place; runs of spaces cannot, so those lines must be complete. */
function cellsOf(line) {
  const mark = line.includes('\t') ? '\t' : line.includes('|') ? '|' : null;
  if (!mark) return { cells: line.trim().split(/ {2,}/), exact: true };
  let cells = line.split(mark).map(cell => cell.trim());
  if (mark === '|' && !cells[0] && !cells.at(-1)) cells = cells.slice(1, -1);
  return { cells, exact: false };
}

/** The usual paste: one table row per line. */
function readLines(lines) {
  let header = null;
  const found = { kind: null, rows: [], skipped: 0, others: new Set() };
  let current = false;
  for (const line of lines) {
    const { cells, exact } = cellsOf(line);
    const next = headerOf(cells);
    if (next) {
      found.kind ??= next.kind;
      current = next.kind === found.kind;
      if (!current) found.others.add(next.kind);
      header = next;
      continue;
    }
    if (!header || !current) continue;
    if (cells.filter(Boolean).length < 2) continue;
    const { columns } = header;
    const fits = exact ? cells.length === columns.length : cells.slice(columns.length).every(cell => !cell);
    const rows = fits ? tryRow(header.kind, columns, cells) : null;
    if (rows) found.rows.push(...rows);
    else found.skipped += 1;
  }
  return found;
}

/**
 * Some phones paste one cell per line, and leave blank cells out. A row then
 * counts only when it is complete and another row, or the end, follows it.
 */
function readStream(lines) {
  const cells = lines.flatMap(line => cellsOf(line).cells).filter(Boolean);
  const found = { kind: null, rows: [], skipped: 0, others: new Set() };
  let at = -1;
  let columns = [];
  for (let i = 0; i < cells.length && at < 0; i += 1) {
    let end = i;
    while (end < cells.length && columnOf(cells[end])) end += 1;
    const header = headerOf(cells.slice(i, end));
    if (header) { found.kind = header.kind; columns = header.columns; at = end; }
    else if (end > i) i = end - 1;
  }
  if (at < 0) return found;
  const order = columns.findIndex(key => key === 'serial' || key === 'semester');
  const subject = columns.indexOf('subject');
  const orderOf = start => (order < 0 ? null : Number.parseInt(cells[start + order], 10));
  const withCode = /[a-z]{2}.*\([^()]*\d[^()]*\)/i;
  /** Whether a new row, or the end of the table, comes right after the row that ends before "start". */
  const endsWell = (start, previous) => {
    if (start >= cells.length) return true;
    if (order !== 0) return subject !== 0 || /[a-z]{2}/i.test(cells[start]);
    if (Number(cells[start]) === previous + 1) return true;
    // Not the next number: only the end of the table will do. A row that lost a cell ends in the next row's number instead.
    return !/^\d/.test(cells[start]) && Number(cells[start - 1]) !== previous + 1 && !cells.slice(start).some(cell => withCode.test(cell));
  };
  let last = null;
  let gap = at;
  while (at + columns.length <= cells.length) {
    const rows = tryRow(found.kind, columns, cells.slice(at, at + columns.length));
    if (rows && endsWell(at + columns.length, orderOf(at))) {
      // Whatever was passed over to get here was a row that could not be read.
      if (gap < at) found.skipped += 1;
      found.rows.push(...rows);
      last = orderOf(at);
      at += columns.length;
      gap = at;
    } else at += 1;
  }
  const rest = cells.slice(gap);
  if (rest.some(cell => withCode.test(cell)) || (last !== null && Number(rest[0]) === last + 1)) found.skipped += 1;
  return found;
}

/** "2026 ODD SEM" → 2026ODDSEM. Blank when the page names none, or several (an open drop-down). */
function semesterCodeOf(text) {
  const codes = new Set([...text.matchAll(/\b(20\d{2})[-_ ]?(ODD|EVE)N?[-_ ]?SEM(?:ESTER)?\b/gi)].map(match => `${match[1]}${match[2].toUpperCase()}SEM`));
  return codes.size === 1 ? [...codes][0] : '';
}

const identity = {
  attendance: row => row.code || row.name,
  marks: row => `${row.code || row.subject}|${row.exam}`,
  exams: row => `${row.code || row.name}|${row.date}|${row.start}`,
  results: row => String(row.semester),
};

/** Drops exact repeats; two different rows for the same thing are both left out, since neither can be trusted. */
function withoutRepeats(kind, rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = identity[kind](row);
    const versions = groups.get(key) ?? new Map();
    versions.set(JSON.stringify(row), row);
    groups.set(key, versions);
  }
  const lists = [...groups.values()].map(versions => [...versions.values()]);
  return { rows: lists.filter(list => list.length === 1).flat(), clashes: lists.filter(list => list.length > 1).length };
}

const HOW_TO_COPY = 'Open Attendance, Exam schedule, Marks or SGPA/CGPA on the JIIT portal, wait for the table, select the whole page including the column headings, and copy it.';
const no = (reason, message, next = HOW_TO_COPY) => ({ ok: false, reason, message, next });

/** Pasted portal text → rows to check, or a refusal that says what to do next. */
export function parsePortalText(input) {
  const text = String(input ?? '').normalize('NFKC').replace(/\r\n?/g, '\n').replace(/[\u00A0\u2007\u202F]/g, ' ').replace(/[\u200B-\u200F\u2060\uFEFF]/g, '');
  if (!text.trim()) return no('empty', 'There is nothing to read yet.');
  if (text.length > MAX_TEXT) return no('too-long', 'That is much more text than one portal page.', 'Copy a single page of the portal and paste only that.');

  const lines = text.split('\n').filter(line => line.trim());
  let found = readLines(lines);
  if (!found.rows.length) {
    const stream = readStream(lines);
    if (stream.rows.length || !found.kind) found = stream;
  }

  if (!found.kind) {
    if (/\b(captcha|sign in with google|forgot password|log ?in)\b/i.test(text)) return no('sign-in', 'That looks like the portal’s sign-in page.', `Sign in on the JIIT portal first. ${HOW_TO_COPY}`);
    return no('no-table', 'No portal table with column headings was found in that.');
  }
  const label = KIND_LABELS[found.kind];
  const { rows, clashes } = withoutRepeats(found.kind, found.rows);
  const skipped = found.skipped + clashes;
  if (!rows.length || (found.kind === 'attendance' && rows.every(row => row.percentage === null))) {
    return no('no-rows', `The ${label} headings are there, but no row could be read with certainty.`, 'Wait until the portal has finished loading the table, then copy the whole page again. On a phone, turning it sideways or switching on “Desktop site” can help.');
  }
  if (skipped > rows.length) return no('unclear', `Most of that ${label} table could not be read with certainty, so nothing was filled in.`, 'Copy the page again with “Desktop site” switched on, or use the portal’s PDF if it offers one.');
  if (rows.length > MAX_ROWS) return no('too-long', 'That is more rows than one portal page has.', 'Copy a single page of the portal and paste only that.');
  if (found.kind === 'results') rows.sort((a, b) => a.semester - b.semester);

  return {
    ok: true,
    kind: found.kind,
    rows,
    skipped,
    alsoFound: [...found.others],
    semesterCode: semesterCodeOf(text),
    enrollmentNo: text.match(/\benrol?l?ment\s*(?:no|number)?\s*[.:\-]*\s*([A-Z0-9]*\d[A-Z0-9]{5,13})\b/i)?.[1].toUpperCase() ?? '',
  };
}

const between = (value, max, whole) => value === null || (Number.isFinite(value) && value >= 0 && value <= max && (!whole || Number.isInteger(value)));

/** The student may edit every cell, so the same limits are checked again before saving. Returns a problem per row number. */
export function checkRows(kind, rows) {
  const problems = {};
  const seen = new Set();
  rows.forEach((row, at) => {
    const name = kind === 'marks' ? row.subject : row.name;
    const key = identity[kind]({ ...row, code: String(row.code ?? '').trim() });
    if (kind !== 'results' && !name?.trim()) problems[at] = 'Add the subject’s name.';
    else if (seen.has(key)) problems[at] = 'This is in the list twice.';
    else if (kind === 'attendance') {
      if ((row.held === null) !== (row.attended === null)) problems[at] = 'Give both attended and held, or neither.';
      else if (!between(row.held, 500, true) || !between(row.attended, 500, true) || (row.held !== null && row.attended > row.held)) problems[at] = 'Attended can’t be more than held, in whole classes.';
      else if (!between(row.percentage, 100)) problems[at] = 'A percentage is between 0 and 100.';
    } else if (kind === 'marks') {
      if (!row.exam?.trim()) problems[at] = 'Say which exam this is, such as T1.';
      else if (!between(row.obtained, 500) || !between(row.full, 500) || (row.obtained !== null && row.full !== null && row.obtained > row.full)) problems[at] = 'Marks can’t be more than the full marks.';
    } else if (kind === 'results') {
      if (!between(row.semester, 12, true) || !row.semester) problems[at] = 'A semester is between 1 and 12.';
      else if (!between(row.sgpa, 10) || !between(row.cgpa, 10)) problems[at] = 'SGPA and CGPA are between 0 and 10.';
      else if (!between(row.credits, 400)) problems[at] = 'Check the credits.';
    } else if (!/^20\d{2}-\d{2}-\d{2}$/.test(row.date ?? '')) problems[at] = 'Add the exam’s date.';
    seen.add(key);
  });
  return problems;
}
