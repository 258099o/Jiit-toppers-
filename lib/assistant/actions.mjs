/**
 * Things Topper can do, not just answer: add a study task, build the
 * revision plan, set the attendance target, or open a page. Parsed on the
 * student's device from plain English (and a little Hinglish); anything
 * else is a question and goes to the assistant as before.
 */

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** A due date from words like "today", "tomorrow", "kal", "friday", "in 3 days" or "2026-12-30". */
export function parseDue(words, today) {
  const w = String(words ?? '').trim().toLowerCase();
  if (!w) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(w)) return w;
  if (w === 'today' || w === 'aaj' || w === 'tonight') return today;
  if (w === 'tomorrow' || w === 'kal') return addDays(today, 1);
  if (w === 'day after tomorrow' || w === 'parso') return addDays(today, 2);
  const inDays = /^in (\d{1,2}) days?$/.exec(w);
  if (inDays) return addDays(today, Number(inDays[1]));
  if (w === 'next week') return addDays(today, 7);
  const day = WEEKDAYS.findIndex(d => w === d || w === `next ${d}` || w === d.slice(0, 3));
  if (day >= 0) {
    const now = new Date(`${today}T00:00:00Z`).getUTCDay();
    return addDays(today, ((day - now + 7) % 7) || 7);
  }
  return null;
}

const DUE = '(?:\\s+(?:by|on|due|for|before)\\s+|\\s+)(today|tonight|tomorrow|kal|aaj|parso|day after tomorrow|next week|in \\d{1,2} days?|(?:next )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)|\\d{4}-\\d{2}-\\d{2})$';

/**
 * @param {string} prompt
 * @param {string} today YYYY-MM-DD
 * @param {Array<{ href: string, label: string, keywords?: string }>} pages
 * @returns {{ kind: 'task', title: string, dueDate: string | null } | { kind: 'plan' } | { kind: 'target', value: number } | { kind: 'open', href: string, label: string } | null}
 */
export function parseAction(prompt, today, pages = []) {
  const text = String(prompt ?? '').trim().replace(/[.!]+$/, '');
  if (!text || text.length > 200 || text.includes('?')) return null;

  if (/^(?:please\s+)?(?:plan|make|build|create)\s+(?:me\s+)?(?:a\s+|my\s+)?(?:revision|study|exam)\s+(?:plan|schedule|timetable)\b|^plan my (?:revision|exams?|studies)\b/i.test(text)) return { kind: 'plan' };

  const target = /^(?:set\s+)?(?:my\s+)?attendance\s+target\s+(?:to\s+)?(\d{2})\s*%?$/i.exec(text);
  if (target && Number(target[1]) >= 50 && Number(target[1]) <= 95) return { kind: 'target', value: Number(target[1]) };

  const task = /^(?:please\s+)?(?:add(?:\s+a)?\s+task|add\s+to\s+(?:my\s+)?(?:list|tasks|plan)|add|remind me to|todo|to-?do|task)\s*:?\s+(.+)$/i.exec(text);
  if (task) {
    let title = task[1].trim();
    let dueDate = null;
    const due = new RegExp(DUE, 'i').exec(title);
    if (due) {
      const parsed = parseDue(due[1], today);
      if (parsed) { dueDate = parsed; title = title.slice(0, due.index).trim(); }
    }
    title = title.replace(/\s+(?:to|in)\s+my\s+(?:list|tasks|plan)$/i, '').trim();
    if (title.length >= 2) return { kind: 'task', title: title.slice(0, 120), dueDate };
  }

  const open = /^(?:open|go to|goto|show(?: me)?|take me to)\s+(?:the\s+|my\s+)?(.+?)(?:\s+page)?$/i.exec(text);
  if (open) {
    const want = open[1].toLowerCase();
    const hit = pages.find(p => p.label.toLowerCase() === want)
      ?? pages.find(p => p.label.toLowerCase().includes(want) || want.includes(p.label.toLowerCase()))
      ?? pages.find(p => (p.keywords ?? '').split(/\s+/).includes(want));
    if (hit) return { kind: 'open', href: hit.href, label: hit.label };
  }
  return null;
}
