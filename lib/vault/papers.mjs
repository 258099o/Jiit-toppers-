import { VAULT_EXAMS } from './classify.mjs';
import { SORTS } from './query.mjs';

const one = value => (Array.isArray(value) ? value[0] : value);
const whole = (value, low, high) => {
  const text = String(one(value) ?? '');
  const number = Number(text);
  return /^\d{1,4}$/.test(text) && number >= low && number <= high ? number : undefined;
};

/** Filters from the address of the past papers page. Anything it does not understand is ignored, never an error. */
export function readPaperFilters(params = {}) {
  const q = String(one(params.q) ?? '').trim().slice(0, 80);
  const subject = String(one(params.subject) ?? '');
  const exam = String(one(params.exam) ?? '');
  const sort = String(one(params.sort) ?? '');
  const filters = {
    q: q || undefined,
    subject: /^[a-z0-9-]{1,80}$/.test(subject) ? subject : undefined,
    semester: whole(params.semester, 1, 8),
    year: whole(params.year, 2000, 2039),
    exam: VAULT_EXAMS.includes(exam) ? exam : undefined,
    sort: SORTS.includes(sort) ? sort : undefined,
    page: whole(params.page, 1, 1000),
  };
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));
}

/** The address that shows these filters, so any search can be shared or bookmarked. */
export function papersHref(filters = {}) {
  const params = new URLSearchParams();
  for (const name of ['q', 'subject', 'semester', 'year', 'exam', 'sort', 'page']) {
    const value = filters[name];
    if (value && !(name === 'page' && Number(value) === 1)) params.set(name, String(value));
  }
  const query = params.toString();
  return query ? `/papers?${query}` : '/papers';
}
