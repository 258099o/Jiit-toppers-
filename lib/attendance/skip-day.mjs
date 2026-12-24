/**
 * "Can I skip this day?": the student's own timetable for a weekday, matched
 * to their latest portal attendance, with each subject's percentage after
 * missing that day's classes. Each timetable slot counts as one class, an
 * estimate. See tests/skip-day.test.mjs.
 */
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const compact = (s) => norm(s).replace(/ /g, '');
const FILLER = new Set(['and', 'of', 'the', 'to', 'in', 'for', 'a', 'an', 'lab', 'laboratory']);
const tokens = (s) => norm(s).split(' ').filter(w => w && !FILLER.has(w));

/** Finds the attendance row for a timetable slot: by subject code first, then by name. */
export function matchSubject(slot, rows) {
  const code = compact(slot.code);
  if (code) {
    const byCode = rows.find(r => compact(r.key) === code || compact(r.key).endsWith(code) || code.endsWith(compact(r.key)));
    if (byCode) return byCode;
  }
  const words = tokens(slot.subject);
  if (!words.length) return null;
  const covers = (a, b) => a.length > 0 && a.every(w => b.includes(w));
  return rows.find(r => norm(r.name) === norm(slot.subject))
    ?? rows.find(r => { const other = tokens(r.name); return covers(words, other) || covers(other, words); })
    ?? null;
}

export function skipDay(slots, rows, target = 75) {
  const bySubject = new Map();
  for (const slot of slots ?? []) {
    const id = compact(slot.code) || norm(slot.subject);
    if (!id) continue;
    const entry = bySubject.get(id) ?? { subject: slot.subject || slot.code, code: slot.code, classes: 0, slot };
    entry.classes += 1;
    bySubject.set(id, entry);
  }
  const subjects = [...bySubject.values()].map(entry => {
    const row = matchSubject(entry.slot, rows ?? []);
    if (!row || !(row.held > 0)) return { subject: entry.subject, code: entry.code, classes: entry.classes, matched: false };
    const now = (row.attended / row.held) * 100;
    const after = (row.attended / (row.held + entry.classes)) * 100;
    return { subject: entry.subject, code: entry.code, classes: entry.classes, matched: true, now, after, safe: after >= target };
  });
  const matched = subjects.filter(s => s.matched);
  const verdict = !subjects.length ? 'no-classes'
    : matched.some(s => !s.safe) ? 'risky'
    : matched.length < subjects.length ? 'partly-known'
    : 'safe';
  return { verdict, subjects };
}
