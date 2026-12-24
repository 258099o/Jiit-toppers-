/**
 * Real questions, as the teacher or examiner wrote them: pulls numbered
 * questions ("Q1.", "Q 2)", "Question 3", "4.", "5)") out of a tutorial sheet,
 * an assignment's instructions or a pasted past paper, keeping sub-parts
 * ("(a)", "b)") with their question. Nothing is rewritten or made up.
 * See tests/questions.test.mjs.
 */
const START = /^\s*(?:q(?:uestion|ues|n)?\.?\s*(\d{1,2})\s*[.):\-]?|(\d{1,2})\s*[.)]|\[(\d{1,2})\])\s+(.*)$/i;
const SUB = /^\s*(?:\(?[a-hivx]{1,4}\)|[a-h]\.)\s+/i;
const NOISE = /^(?:page \d+|max(?:imum)? marks?|time:|duration|roll no|enrol+ment|instructions?:?|note:)/i;
export const MAX_QUESTIONS = 40;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
const tidy = s => s.replace(/\s+/g, ' ').trim();

/** Numbered questions from text, in order: [{ id, number, text }]. */
export function extractQuestions(text, source = '') {
  const out = [];
  let current = null;
  const finish = () => {
    if (!current) return;
    const body = tidy(current.lines.join(' '));
    if (body.length >= 15 && body.length <= 900 && /[a-z]{3}/i.test(body)) out.push({ id: `q:${hash(source + body)}`, number: current.number, text: body });
    current = null;
  };
  for (const raw of String(text ?? '').slice(0, 60_000).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || NOISE.test(line)) continue;
    const m = START.exec(line);
    if (m && !SUB.test(line)) {
      finish();
      current = { number: Number(m[1] ?? m[2] ?? m[3]), lines: [m[4]] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  finish();
  // Prose with no numbering: fall back to sentences that end in a question mark.
  if (!out.length) {
    for (const part of String(text ?? '').slice(0, 60_000).split(/(?<=\?)\s+/)) {
      const q = tidy(part);
      if (q.endsWith('?') && q.length >= 20 && q.length <= 600) out.push({ id: `q:${hash(source + q)}`, number: out.length + 1, text: q });
    }
  }
  const seen = new Set();
  return out.filter(q => (seen.has(q.text.toLowerCase()) ? false : (seen.add(q.text.toLowerCase()), true))).slice(0, MAX_QUESTIONS);
}

/** Whether a Classroom post looks like practice material: a tutorial, sheet, assignment, quiz or past paper. */
export function looksLikePractice(title) {
  return /\b(tut(orial)?s?|assignments?|sheets?|problems?|questions?|quiz(zes)?|pyqs?|papers?|tests?|exams?|minor|major|t[123]|end ?sem|mid ?sem|practice|worksheet|lab)\b/i.test(String(title ?? ''));
}

/** Words that tie a Classroom course name to a subject name, for picking the next exam's course. */
export function sameSubject(a, b) {
  const words = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(w => w.length > 2 && !['and', 'the', 'for', 'lab', 'section', 'batch', 'odd', 'even', 'sem'].includes(w));
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return false;
  const shared = x.filter(w => y.includes(w)).length;
  return shared >= Math.min(2, Math.min(x.length, y.length));
}
