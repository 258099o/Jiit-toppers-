import { VAULT_KINDS, VAULT_KIND_LABEL } from './classify.mjs';

/** Lower-case, no punctuation or spacing, so "Maths - 1" and "maths-1" are one subject. */
export const subjectSlug = name => String(name ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

const SMALL = new Set(['and', 'of', 'the', 'for', 'in', 'to', 'with', 'using', 'a', 'an']);
/** "Data Structures and Algorithms" → "dsa", which is how students search. */
export function acronym(name) {
  const words = String(name ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(word => word && !SMALL.has(word));
  return words.length > 1 ? words.map(word => (/^\d+$/.test(word) ? '' : word[0])).join('') : '';
}

export const SORTS = ['relevant', 'newest', 'helpful', 'name', 'year'];

const has = (list, value) => list.length === 0 || list.includes(value);

const FILTERS = {
  campus: (item, value) => !item.campus || item.campus === value,
  branch: (item, value) => has(item.branches, value),
  semester: (item, value) => item.semester === value,
  subject: (item, value) => item.subjectSlug === value,
  kind: (item, value) => item.kind === value,
  year: (item, value) => item.year === value,
  exam: (item, value) => item.exam === value,
};

function score(item, terms) {
  const title = item.title.toLowerCase();
  const subject = (item.subject ?? '').toLowerCase();
  const short = acronym(item.subject);
  const code = (item.code ?? '').toLowerCase();
  const label = `${VAULT_KIND_LABEL[item.kind]} ${item.kind} ${item.exam ?? ''} ${item.year ?? ''}`.toLowerCase();
  let total = 0;
  for (const term of terms) {
    if (short === term) total += 9;
    else if (code.includes(term)) total += 8;
    else if (subject.split(/\s+/).some(word => word.startsWith(term))) total += 6;
    else if (title.startsWith(term)) total += 6;
    else if (title.includes(term)) total += 4;
    else if (subject.includes(term)) total += 3;
    else if (label.includes(term)) total += 2;
    else return 0;
  }
  return total;
}

const byName = (a, b) => a.title.localeCompare(b.title, 'en', { numeric: true, sensitivity: 'base' });
const ORDER = {
  newest: (a, b) => b.addedAt - a.addedAt || byName(a, b),
  helpful: (a, b) => b.helpful - a.helpful || b.addedAt - a.addedAt || byName(a, b),
  name: byName,
  year: (a, b) => (b.year ?? 0) - (a.year ?? 0) || byName(a, b),
};

/**
 * Filters, ranks and pages the library, and counts what each filter would
 * give so the page never offers a choice that leads nowhere.
 */
export function queryVault(items, params = {}) {
  const terms = String(params.q ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 8);
  const scores = new Map();
  let pool = items;
  if (params.ids) { const wanted = new Set(params.ids); pool = pool.filter(item => wanted.has(item.id)); }
  if (terms.length) pool = pool.filter(item => { const value = score(item, terms); if (value) scores.set(item.id, value); return value > 0; });

  const active = Object.keys(FILTERS).filter(key => params[key] !== undefined && params[key] !== null && params[key] !== '');
  const matches = except => pool.filter(item => active.every(key => key === except || FILTERS[key](item, params[key])));

  const count = (key, values) => {
    const counts = {};
    for (const item of matches(key)) for (const value of values(item)) if (value !== null && value !== undefined) counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  };
  const subjects = new Map();
  for (const item of matches('subject')) {
    if (!item.subject) continue;
    const entry = subjects.get(item.subjectSlug) ?? { slug: item.subjectSlug, name: item.subject, code: item.code, count: 0 };
    entry.count += 1;
    entry.code ??= item.code;
    subjects.set(item.subjectSlug, entry);
  }

  const found = matches(null);
  const sort = SORTS.includes(params.sort) ? params.sort : terms.length ? 'relevant' : 'newest';
  if (params.ids && !params.sort && !terms.length) {
    const position = new Map(params.ids.map((id, index) => [id, index]));
    found.sort((a, b) => position.get(a.id) - position.get(b.id));
  } else if (sort === 'relevant') found.sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0) || ORDER.helpful(a, b));
  else found.sort(ORDER[sort]);

  const pageSize = Math.min(60, Math.max(1, params.pageSize ?? 24));
  const pages = Math.max(1, Math.ceil(found.length / pageSize));
  const page = Math.min(pages, Math.max(1, params.page ?? 1));
  return {
    items: found.slice((page - 1) * pageSize, page * pageSize),
    total: found.length, page, pages, sort,
    facets: {
      campus: count('campus', item => (item.campus ? [item.campus] : ['62', '128'])),
      branch: count('branch', item => item.branches),
      semester: count('semester', item => [item.semester]),
      kind: count('kind', item => [item.kind]),
      year: count('year', item => [item.year]),
      exam: count('exam', item => [item.exam]),
      subjects: [...subjects.values()].sort((a, b) => a.name.localeCompare(b.name)),
    },
  };
}

/** Everything one subject has, grouped by type in reading order. */
export function subjectShelf(items, slug) {
  const own = items.filter(item => item.subjectSlug === slug);
  if (!own.length) return null;
  const order = ['SYLLABUS', ...VAULT_KINDS.filter(kind => kind !== 'SYLLABUS')];
  return {
    slug,
    name: own[0].subject,
    code: own.find(item => item.code)?.code ?? null,
    semesters: [...new Set(own.map(item => item.semester).filter(Boolean))].sort((a, b) => a - b),
    branches: [...new Set(own.flatMap(item => item.branches))].sort(),
    total: own.length,
    groups: order.flatMap(kind => {
      const list = own.filter(item => item.kind === kind).sort(kind === 'PYQ' ? ORDER.year : byName);
      return list.length ? [{ kind, items: list }] : [];
    }),
  };
}

/** One entry per subject with how many files of each type it has, for the subject cards. */
export function subjectCards(items) {
  const subjects = new Map();
  for (const item of items) {
    if (!item.subjectSlug || !item.subject) continue;
    let card = subjects.get(item.subjectSlug);
    if (!card) subjects.set(item.subjectSlug, card = { slug: item.subjectSlug, name: item.subject, code: null, semesters: [], branches: [], everyBranch: false, total: 0, kinds: {} });
    card.code ??= item.code;
    if (item.semester && !card.semesters.includes(item.semester)) card.semesters.push(item.semester);
    // A student upload names no branch, which says nothing about the subject.
    if (item.branches.length) card.branches.push(...item.branches.filter(code => !card.branches.includes(code)));
    else if (item.source !== 'student') card.everyBranch = true;
    card.total += 1;
    card.kinds[item.kind] = (card.kinds[item.kind] ?? 0) + 1;
  }
  return [...subjects.values()]
    .map(({ everyBranch, ...card }) => ({ ...card, semesters: card.semesters.sort((a, b) => a - b), branches: everyBranch ? [] : card.branches.sort() }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

/** Subjects of one semester and branch or, when searching, matches from every semester. */
export function findSubjects(cards, { semester = null, branch = null, q = '' } = {}) {
  const terms = q.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!terms.length) return cards.filter(card => card.semesters.includes(semester) && (!branch || has(card.branches, branch)));
  return cards.filter(card => {
    const words = card.name.toLowerCase().split(/[^a-z0-9]+/);
    const short = acronym(card.name);
    const code = (card.code ?? '').toLowerCase();
    return terms.every(term => short.startsWith(term) || code.includes(term) || words.some(word => word.startsWith(term)));
  });
}

/** Files for the student's own semester and branch they have not opened, best first. */
export function recommend(items, { semester, branch = null, opened = [], limit = 6 }) {
  if (!semester) return [];
  const seen = new Set(opened);
  const recentSubjects = new Set(items.filter(item => seen.has(item.id)).map(item => item.subjectSlug));
  const weight = item => (recentSubjects.has(item.subjectSlug) ? 3 : 0) + Math.min(5, item.helpful) + (item.kind === 'PYQ' || item.kind === 'IMPORTANT' ? 1 : 0);
  const pool = items
    .filter(item => item.semester === semester && item.subject && !seen.has(item.id) && (!branch || has(item.branches, branch)))
    .sort((a, b) => weight(b) - weight(a) || b.addedAt - a.addedAt || byName(a, b));
  // Spread across subjects instead of six files from one.
  const perSubject = new Map();
  const picked = [];
  for (const item of pool) {
    const used = perSubject.get(item.subjectSlug) ?? 0;
    if (used >= 2) continue;
    perSubject.set(item.subjectSlug, used + 1);
    picked.push(item);
    if (picked.length === limit) break;
  }
  return picked;
}

/** The community tag for a subject: its slug, cut at a word to the 24 characters a tag may have. */
export function subjectTag(slug) {
  if (slug.length <= 24) return slug;
  const cut = slug.slice(0, 25);
  return cut.slice(0, Math.max(cut.lastIndexOf('-'), 1));
}

/** True when a subject typed by hand, on an exam or a notice, means this subject: by name, code or initials. */
export function isAboutSubject(label, { name, code }) {
  const typed = subjectSlug(label);
  if (!typed) return false;
  return typed === subjectSlug(name) || typed === subjectSlug(code) || typed === acronym(name);
}

/** Files other people added lately for this semester and branch, newest first. The curated list carries no dates. */
export function newFiles(items, { semester, branch = null, now = Date.now(), days = 30, limit = 6 }) {
  const since = now - days * 86_400_000;
  return items
    .filter(item => item.addedAt >= since && item.subject && item.semester === semester && (!branch || has(item.branches, branch)))
    .sort(ORDER.newest)
    .slice(0, limit);
}
