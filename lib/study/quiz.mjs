/**
 * Quiz me from my notes, without a language model: finds the terms a set of
 * notes defines ("A stack is a ...", "Latency: the time ...") and the key
 * terms its sentences use, and turns them into multiple-choice questions
 * (which term matches this definition?) and fill-in-the-blank questions.
 * Missed questions become flashcards (lib/study/leitner.mjs). See tests/quiz.test.mjs.
 */

const STOP = new Set('a an the and or but of to in on at for with by from as is are was were be been being this that these those it its into than then there their they them we you your our can may might will would should could also such which who whom whose what when where why how not no yes all any each every some most more less very only just both either neither other another same so if else while about above below between through during before after over under again further once here very each few own too s t don now one two three'.split(' '));
const DEFINE = /^\s*(?:an?\s+|the\s+)?([A-Za-z][\w\s()\-/+.#]{1,58}?)\s+(?:is|are|refers to|means|is called|is defined as|is known as|denotes)\s+(.{12,260})$/i;
const COLON = /^\s*[-*•\d.)\s]*([A-Za-z][\w\s()\-/+.#]{1,50}?)\s*[:\u2013\u2014-]\s+(.{12,260})$/;

export const MAX_NOTES = 20_000;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(list, rand) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const tidy = s => s.replace(/\s+/g, ' ').trim();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/** Notes split into lines and sentences worth asking about. */
export function sentencesOf(text) {
  const out = [];
  for (const line of String(text ?? '').slice(0, MAX_NOTES).split(/\r?\n/)) {
    const clean = tidy(line.replace(/^[#>*\-•\s]+/, ''));
    if (!clean) continue;
    // A "Term: definition" line stays whole; prose splits into sentences.
    if (COLON.test(clean)) { out.push(clean); continue; }
    for (const part of clean.split(/(?<=[.?!])\s+(?=[A-Z(])/)) {
      const words = part.split(' ').length;
      if (words >= 5 && words <= 60) out.push(part.replace(/[.\s]+$/, ''));
    }
  }
  return out;
}

/** Terms the notes define, with their definitions. */
export function definitions(sentences) {
  const seen = new Set();
  const out = [];
  for (const s of sentences) {
    const m = COLON.exec(s) ?? DEFINE.exec(s);
    if (!m) continue;
    const term = tidy(m[1]).replace(/^(an?|the)\s+/i, '');
    const words = term.split(' ').length;
    if (words > 6 || term.length < 2 || STOP.has(term.toLowerCase())) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ term, definition: tidy(m[2]).replace(/[.\s]+$/, '') });
  }
  return out;
}

/** Key words of the notes: long, repeated or technical-looking words, most frequent first. */
export function keyTerms(sentences) {
  const count = new Map();
  for (const s of sentences) {
    for (const raw of s.split(/[^A-Za-z0-9+#\-]+/)) {
      const w = raw.replace(/^-+|-+$/g, '');
      if (w.length < 4 || STOP.has(w.toLowerCase()) || /^\d+$/.test(w)) continue;
      const acronym = /^[A-Z][A-Z0-9]{1,6}$/.test(w);
      if (!acronym && w.length < 6) continue;
      const key = acronym ? w : w.toLowerCase();
      count.set(key, (count.get(key) ?? 0) + (acronym ? 2 : 1));
    }
  }
  return [...count].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map(([w]) => w);
}

/**
 * Questions from notes: { id, kind, prompt, options, answer (index), why }.
 * The same notes always give the same questions, in the same order.
 */
export function makeQuiz(text, count = 8) {
  const sentences = sentencesOf(text);
  const defs = definitions(sentences);
  const terms = keyTerms(sentences);
  const rand = rng(hash(sentences.join('|')));
  const defined = defs.map(d => d.term);
  // Words that read like verbs or filler make poor wrong answers.
  const nounish = t => /^[A-Z0-9]{2,7}$/.test(t) || !/(?:ing|ed|es|ly|self|ive)$/i.test(t) || defined.some(d => d.toLowerCase() === t.toLowerCase());
  const others = terms.filter(nounish);
  const questions = [];
  const used = new Set();

  /** Wrong answers: other defined terms first, then other key terms; never a word already in the question. */
  const distractors = (answer, n, prompt) => {
    const lowerPrompt = prompt.toLowerCase();
    const ok = t => t.toLowerCase() !== answer.toLowerCase() && !lowerPrompt.includes(t.toLowerCase());
    const first = shuffle(defined.filter(ok), rand);
    const rest = shuffle(others.filter(t => ok(t) && !first.some(f => f.toLowerCase() === t.toLowerCase())), rand);
    return [...first, ...rest].slice(0, n);
  };
  const mcq = (id, kind, prompt, answer, why, style = cap) => {
    const wrong = distractors(answer, 3, prompt);
    if (wrong.length < 2) return null;
    const options = shuffle([answer, ...wrong].map(style), rand);
    return { id, kind, prompt, options, answer: options.indexOf(style(answer)), why };
  };

  for (const d of shuffle(defs, rand)) {
    if (questions.length >= count) break;
    const q = mcq(`def:${hash(d.term + d.definition)}`, 'define', `Which term matches: “${cap(d.definition)}”?`, d.term, `${cap(d.term)}: ${d.definition}.`);
    if (q) { questions.push(q); used.add(d.term.toLowerCase()); }
  }
  // Fill in the blank: a sentence with one of its key terms taken out.
  for (const s of shuffle(sentences, rand)) {
    if (questions.length >= count) break;
    const term = others.find(t => !used.has(t.toLowerCase()) && new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(s));
    if (!term) continue;
    const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const shown = s.match(re)[0];
    const keepCase = t => (/^[A-Z0-9]{2,7}$/.test(t) ? t : shown === shown.toLowerCase() ? t.toLowerCase() : cap(t));
    const q = mcq(`gap:${hash(s + term)}`, 'blank', `Fill in the blank: “${cap(s.replace(re, '_____'))}”`, shown, cap(s) + '.', keepCase);
    if (q) { questions.push(q); used.add(term.toLowerCase()); }
  }
  return questions;
}

/** A missed question as a flashcard front and back. */
export function asFlashcard(question) {
  return { front: question.prompt.slice(0, 400), back: [question.options[question.answer], question.why].filter(Boolean).join(' · ').slice(0, 400) };
}
