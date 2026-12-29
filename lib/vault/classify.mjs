/**
 * Works out where a Drive file belongs (campus, branch, semester, subject,
 * type, year) from its folder names first and its own name second. It only
 * reports what the names say; anything it cannot tell stays empty so a
 * moderator can fill it in.
 */

export const VAULT_KINDS = /** @type {const} */ ([
  'NOTE', 'SLIDES', 'ASSIGNMENT', 'TUTORIAL', 'PYQ', 'LAB', 'IMPORTANT', 'BOOK', 'SYLLABUS', 'CHEAT_SHEET', 'OTHER',
]);

export const VAULT_KIND_LABEL = {
  NOTE: 'Notes',
  SLIDES: 'Lecture slides',
  ASSIGNMENT: 'Assignments',
  TUTORIAL: 'Tutorials',
  PYQ: 'Previous-year papers',
  LAB: 'Lab files and manuals',
  IMPORTANT: 'Important questions',
  BOOK: 'Reference books',
  SYLLABUS: 'Syllabus',
  CHEAT_SHEET: 'Cheat sheets',
  OTHER: 'Other',
};

/** The order exams come in a semester. */
export const VAULT_EXAMS = /** @type {const} */ (['T1', 'T2', 'T3', 'MIDTERM', 'END_SEM', 'QUIZ']);
export const EXAM_LABEL = { T1: 'T1', T2: 'T2', T3: 'T3', MIDTERM: 'Mid-term', END_SEM: 'End semester', QUIZ: 'Quiz' };

const clean = value => String(value ?? '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();

const KIND_RULES = [
  ['SYLLABUS', /\b(syllabus|syllabi|course (outline|description|handout)|lesson plan)\b/i],
  ['IMPORTANT', /\b(imp(ortant)?\.?[\s-]*(q(ue)?s?|questions?|topics?)|question bank|most expected)\b/i],
  ['PYQ', /\b(pyqs?|previous[\s-]*year|past[\s-]*(year|papers?)|question papers?|q(uestion)?[\s-]?papers?|exam papers?|papers)\b/i],
  ['LAB', /\b(labs?|practicals?|experiments?|lab ?manuals?|viva)\b/i],
  ['TUTORIAL', /\b(tut(orial)?s?(\s?sheets?)?)\b/i],
  ['ASSIGNMENT', /\b(assignments?|homework|problem sets?)\b/i],
  ['CHEAT_SHEET', /\b(cheat[\s-]?sheets?|formula(e|s)?( sheets?)?|short notes?|quick revision)\b/i],
  ['SLIDES', /\b(slides?|ppts?|presentations?)\b/i],
  ['BOOK', /\b((reference|text)?[\s-]?books?|ebooks?|edition)\b/i],
  ['NOTE', /\b(notes?|handwritten|lectures?|lec|study material|class ?work|units?|modules?|chapters?)\b/i],
];
// Exam names on a file mean it is a paper even when the folder does not say so.
const PAPER_NAME = /\b(t[\s-]?[123]|test[\s-]?[123]|mid[\s-]?(sem|term)|end[\s-]?(sem|term)|endsem|midsem)\b/i;

const BRANCH_RULES = [
  ['CSE-CS', /\b((cse|computer science( (and|&) engineering)?)[\s(-]*)?cyber[\s-]?sec(urity)?\b/i],
  ['AIML', /\b(ai[\s&/-]*ml|artificial intelligence and machine learning)\b/i],
  ['RAI', /\b(rai|robotics( and ai)?)\b/i],
  ['MNC', /\b(mnc|maths? (and|&) computing|mathematics (and|&) computing)\b/i],
  ['ACT', /\b(ACT|advanced communication technology)\b/],
  ['VLSI', /\bvlsi\b/i],
  ['ECM', /\b(ecm|electronics (and|&) computer( engineering)?)\b/i],
  ['CSE', /\b(cse|computer science( (and|&) engineering)?)\b/i],
  ['ECE', /\b(ece|electronics (and|&) communication( engineering)?)\b/i],
  ['BT', /\b(bio[\s-]?tech(nology)?|BT)\b/],
  // Upper case only: "it" is an ordinary word.
  ['IT', /\b(IT|[Ii]nformation [Tt]echnology)\b/],
];

const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8 };
const COURSE_CODE = /\b(\d{2}[A-Z]\d{2}[A-Z]{2}\d{3})\b/i;
const GENERIC = /^(jiit( toppers?)?|toppers?|academic(s| vault)?|vault|study( vault| material)?s?|material|resources?|subjects?|all|misc(ellaneous)?|others?|my drive|shared( with me)?|uploads?|new folder|b\.?\s?tech|college|branch(es)?|campus|sem(ester)?s?|other branches|common|core|electives?|odd( sem(ester)?)?|even( sem(ester)?)?|solutions?|solved|unsolved|pdfs?|docs?|files?)$/i;
const UNIT = /^(unit|module|chapter|week|part|co|lecture|lec|topic|set|batch|section)[\s-]*(no\.?)?\s*[\divx]*$/i;
const YEARISH = /^((batch|year|session|ay)[\s-]*)?(20\d{2}([\s–-]+(20)?\d{2})?|(1st|2nd|3rd|4th|first|second|third|fourth) year|year [1-4])$/i;

function campusOf(text) {
  const match = text.match(/\b(?:sec(?:tor)?|jiit|campus)[\s.-]*(62|128)\b/i) ?? text.match(/^\s*(62|128)\s*(campus)?\s*$/i);
  return match ? match[1] : null;
}

function semesterOf(text) {
  const direct = text.match(/\bsem(?:ester)?[\s.-]*(?:no\.?\s*)?([1-8]|viii|vii|vi|iv|v|iii|ii|i)\b/i);
  if (direct) return ROMAN[direct[1].toLowerCase()] ?? Number(direct[1]);
  const ordinal = text.match(/\b([1-8])\s*(?:st|nd|rd|th)[\s-]*sem(?:ester)?\b/i);
  return ordinal ? Number(ordinal[1]) : null;
}

const kindOf = text => KIND_RULES.find(([, rule]) => rule.test(text))?.[0] ?? null;

/** Branches a folder is about, e.g. "CSE & IT". Codes such as CSE-CS win over the CSE inside them. */
function branchesOf(text) {
  let rest = text;
  const found = [];
  for (const [code, rule] of BRANCH_RULES) {
    if (!rule.test(rest)) continue;
    found.push(code);
    rest = rest.replace(rule, ' ');
  }
  // A subject such as "Computer Science Basics" is not a branch folder.
  const leftover = rest.replace(/\b(and|branch|b\.?tech|department|dept|students?|engineering|cse)\b/gi, '').replace(/[^a-z0-9]/gi, '');
  return leftover.length > 2 ? [] : found;
}

/** The exam a paper's own title names, for files that did not come through a sorted folder. */
export const examIn = title => examOf(clean(title));

function examOf(text) {
  const t = text.match(/\b(?:t|test)[\s-]?([123])\b/i);
  if (t) return `T${t[1]}`;
  if (/\bend[\s-]?(sem|term)|endsem\b/i.test(text)) return 'END_SEM';
  if (/\bmid[\s-]?(sem|term)|midsem\b/i.test(text)) return 'MIDTERM';
  if (/\bquiz(zes)?\b/i.test(text)) return 'QUIZ';
  return null;
}

function yearOf(text) {
  const match = text.match(/(?<!\d)(20[0-3]\d)(?!\d)/);
  return match ? Number(match[1]) : null;
}

/** The subject a folder names, or null when the folder is about something else. */
function subjectOf(segment) {
  const code = segment.match(COURSE_CODE)?.[1].toUpperCase() ?? null;
  const name = segment.replace(COURSE_CODE, ' ').replace(/^[\s\d.)(\][–:-]+|[\s(\][–:-]+$/g, '').replace(/\(\s*\)|\[\s*\]/g, '').replace(/\s+/g, ' ').trim();
  if (code) return { code, name: name || code };
  if (name.length < 2 || GENERIC.test(name) || UNIT.test(name) || YEARISH.test(name)) return null;
  if (campusOf(name) || semesterOf(name) || examOf(name)) return null;
  if (branchesOf(name).length) return null;
  // "Notes" is a type; "Physics Notes" is a subject with a type.
  const bare = KIND_RULES.reduce((text, [, rule]) => text.replace(new RegExp(rule.source, 'gi'), ' '), name).replace(/\s+/g, ' ').replace(/^[\s&,/–-]*((and|of|for)\s)?|(\s(and|of|for))?[\s&,/–-]*$/gi, '').trim();
  if (bare.length < 2) return null;
  // Keep names that only contain a type word, such as "Design Lab" or "Engineering Drawing Lab".
  return { code: null, name: kindOf(name) === 'LAB' ? name : bare };
}

/**
 * @param {string[]} folders folder names from the shared folder down
 * @param {string} fileName
 * @param {string} mimeType
 */
export function classifyFile(folders, fileName, mimeType = '') {
  const path = folders.map(clean).filter(Boolean);
  const name = clean(fileName);
  const deepest = [...path].reverse();
  const first = read => { for (const segment of deepest) { const value = read(segment); if (value) return value; } return null; };

  const branches = first(segment => { const list = branchesOf(segment); return list.length ? list : null; }) ?? [];
  const subject = first(subjectOf);
  const code = name.match(COURSE_CODE)?.[1].toUpperCase() ?? null;

  const folderKind = first(segment => (subject && segment.includes(subject.name) && kindOf(segment) === 'LAB' ? null : kindOf(segment)));
  const nameKind = PAPER_NAME.test(name) && !/\b(notes?|solutions?|syllabus)\b/i.test(name) ? 'PYQ' : kindOf(name);
  // A folder called "Unit 2" says little; a file called "Tutorial 2" says more.
  const kind = (folderKind && folderKind !== 'NOTE' ? folderKind : nameKind)
    ?? folderKind
    ?? (subject && kindOf(subject.name) === 'LAB' ? 'LAB' : null)
    ?? (/presentation|powerpoint/.test(mimeType) ? 'SLIDES' : null);

  const semester = first(semesterOf) ?? semesterOf(name);
  const result = {
    campus: first(campusOf) ?? campusOf(name),
    branches,
    semester,
    subject: subject?.name ?? null,
    code: subject?.code ?? code,
    kind: kind ?? 'OTHER',
    exam: kind === 'PYQ' ? examOf(name) ?? first(examOf) : null,
    year: yearOf(name) ?? first(yearOf),
  };
  return { ...result, complete: Boolean(result.semester && result.subject && kind) };
}
