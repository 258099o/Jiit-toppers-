import { calendarEntries, daysBetween, entriesOn, JIIT_HOLIDAYS } from '../calendar/jiit-calendar.mjs';
import { EVENTS, eventsByDate, nextDate } from '../calendar/events.mjs';
import { festivalOn, nextFestival } from '../calendar/festivals.mjs';

/**
 * Answers to date questions ("when is the next holiday?", "when does T2
 * start?") straight from the JIIT 2026-27 academic calendar. Returns null when
 * the question is not about the calendar.
 */

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = ymd => {
  const d = new Date(`${ymd}T00:00:00Z`);
  return `${WD[d.getUTCDay()]}, ${d.getUTCDate()} ${MO[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const range = e => (e.end && e.end !== e.start ? `${fmt(e.start)} to ${fmt(e.end)}` : fmt(e.start));
const when = (today, e) => {
  if (e.start <= today && (e.end ?? e.start) >= today) return 'happening now';
  const d = daysBetween(today, e.start);
  return d === 1 ? 'tomorrow' : `in ${d} days`;
};

/** Upcoming (or ongoing) entries matching a test, soonest first. */
function upcoming(today, test) {
  return calendarEntries().filter(e => (e.end ?? e.start) >= today && test(e));
}

const TOPICS = [
  { re: /\b(holiday|holidays|off day|chutti|leave)\b/, pick: e => e.kind === 'holiday', label: 'holiday' },
  { re: /\b(break|vacation|vacations)\b/, pick: e => e.kind === 'break', label: 'break' },
  { re: /\b(t ?1|test ?1|test-1|t ?2|test ?2|test-2|mid ?term|mid ?sem)\b/, pick: e => /Mid Term examinations|Test-1 examinations|Test-2/.test(e.title) && e.kind === 'exam', label: 'mid-term exams' },
  { re: /\b(end ?sem|end-sem|end semester|finals?|t ?3)\b/, pick: e => /End-semester examinations/.test(e.title), label: 'end-semester exams' },
  { re: /\b(make ?up|makeup)\b/, pick: e => /Make-up/.test(e.title), label: 'make-up exams' },
  { re: /\b(supplementary|supple|back ?paper)\b/, pick: e => /upplementary/.test(e.title), label: 'supplementary exams' },
  { re: /\b(result|results|grades|marks)\b/, pick: e => e.kind === 'results', label: 'results' },
  { re: /\b(registration|register|add.?drop|pre-?registration)\b/, pick: e => /egistration|Add and drop/.test(e.title), label: 'registration dates' },
  { re: /\b(classes (start|begin)|semester (start|begin)|reopen|college open)/, pick: e => e.kind === 'classes' && /start|begin/i.test(e.title), label: 'classes starting' },
  { re: /\b(last day|classes end)\b/, pick: e => /Last day of classes/.test(e.title), label: 'last day of classes' },
  { re: /\b(exam|exams|test|tests)\b/, pick: e => e.kind === 'exam', label: 'exams' },
];

export function calendarAnswer(prompt, today) {
  const q = String(prompt ?? '').toLowerCase();

  // A named festival or holiday ("when is diwali?")
  const named = JIIT_HOLIDAYS.find(h => {
    const word = h.title.toLowerCase().split(/[\s(]/)[0];
    return word.length > 3 && new RegExp(`\\b${escape(word)}\\b`).test(q);
  });
  if (named && /\b(when|date|holiday|off|is)\b/.test(q)) {
    const e = { ...named, kind: 'holiday' };
    const past = (e.end ?? e.start) < today;
    return `${named.title} is a JIIT holiday on ${range(e)}${past ? ' (already passed this academic year)' : `, ${when(today, e)}`}.`;
  }

  // Any other fest or festival by name ("when is diwali?"), the longest match first.
  if (/\b(when|date|kab)\b/.test(q)) {
    const event = EVENTS.filter(e => new RegExp(`\\b${escape(e.name.toLowerCase().split(' (')[0])}\\b`).test(q)).sort((a, b) => b.name.length - a.name.length)[0]
      ?? (/\beid\b/.test(q) ? eventsByDate(today).find(row => row.event.slug.startsWith('eid-'))?.event : undefined);
    if (event) {
      const date = nextDate(event, today);
      if (!date) return `The next date for ${event.name} has not been announced yet.`;
      const e = { start: date.from, end: date.to };
      return `${event.name} is on ${range(e)}, ${when(today, e)}.`;
    }
  }

  if (/\b(today|right now|aaj)\b/.test(q) && /\b(holiday|calendar|happening|on|college|class)/.test(q)) {
    const now = entriesOn(today);
    const fest = festivalOn(today);
    if (!now.length && !fest) return `Nothing special on the JIIT calendar today (${fmt(today)}): a regular day.`;
    return `Today on the JIIT calendar: ${[...now.map(e => `${e.title} (${range(e)})`), ...(fest ? [fest.name] : [])].join('; ')}.`;
  }

  if (/\b(festival|diwali|holi|eid|christmas|new year|dussehra)\b/.test(q) && /\b(next|when|upcoming)\b/.test(q)) {
    const fest = festivalOn(today);
    if (fest) return `It's ${fest.name} today. ${fest.greeting}!`;
    const next = nextFestival(today);
    if (next) return `The next festival is ${next.festival.name} on ${fmt(next.date)}, in ${daysBetween(today, next.date)} days.`;
  }

  for (const topic of TOPICS) {
    if (!topic.re.test(q)) continue;
    const list = upcoming(today, topic.pick);
    if (!list.length) return `I couldn't find any more ${topic.label} on the 2026-27 JIIT calendar after ${fmt(today)}.`;
    const [first, ...rest] = list;
    const more = rest.slice(0, 2).map(e => `${e.title}, ${range(e)}`);
    const lead = first.title.toLowerCase().includes(topic.label.toLowerCase()) ? first.title : `Next ${topic.label}: ${first.title}`;
    return `${lead}, ${range(first)} (${when(today, first)}).${more.length ? ` After that: ${more.join('; ')}.` : ''}`;
  }
  return null;
}
