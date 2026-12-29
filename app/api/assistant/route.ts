import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { buildLocalAssistantReply } from '@/lib/ai-pet-bridge.mjs';
import { calendarAnswer } from '@/lib/assistant/calendar-answers.mjs';
import { festivalOn, istYmd, nextFestival } from '@/lib/calendar/festivals.mjs';
import { upcomingEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { getViewer } from '@/lib/auth/viewer';
import { parseBody, sameOrigin } from '@/lib/http/api';
import { DAY_NAMES, istNow, MEAL_LABEL, MEALS, mealsFor, weekStartOf } from '@/lib/mess/mess.mjs';
import { limitAddress, limitCaller } from '@/lib/server/ip-throttle';
import { llmProvider } from '@/lib/server/llm';
import { loadClassroom } from '@/lib/server/classroom';
import { loadMessMenus } from '@/lib/server/mess';
import { loadCampusRooms } from '@/lib/server/rooms';
import { DAY_END, DAY_START, roomsAt, searchTeachers, teacherAt } from '@/lib/rooms/free-rooms.mjs';
import { primaryNav, quickActions } from '@/lib/site/nav';
import { searchContent } from '@/lib/server/search';
import { loadCampusWeather } from '@/lib/server/weather';
import { JIIT_NOIDA, timeOfDay, WEATHER_LABEL } from '@/lib/world/sky.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z
  .object({
    message: z.string().trim().min(1).max(4000),
    history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(6000) }).strict()).max(16).optional(),
    section: z.string().max(40).optional(),
    /** Spoken conversation: short, plain sentences with no formatting. */
    voice: z.boolean().optional(),
    /** The student's own attendance, exams, marks, timetable and tasks, from their browser (lib/client/assistant-context.ts). */
    myData: z.string().max(8000).optional(),
  })
  .strict();

type Link = { label: string; href: string };

type Student = { name: string | null; branch: string | null; semester: number | null };

const clock = (iso: string | null) => (iso ? iso.slice(11, 16) : null);

async function weatherLine() {
  const w = await loadCampusWeather();
  const part = timeOfDay(Date.now(), JIIT_NOIDA.lat, JIIT_NOIDA.lon);
  if (!w) return `It's ${part} at JIIT Noida. Live weather is unavailable right now.`;
  return `It's ${part} at JIIT Noida: ${WEATHER_LABEL[w.weather].toLowerCase()}${w.temperatureC != null ? `, ${Math.round(w.temperatureC)}°C` : ''}${w.windKmh != null ? `, wind ${Math.round(w.windKmh)} km/h` : ''}. Sunrise ${clock(w.sunrise) ?? '?'}, sunset ${clock(w.sunset) ?? '?'} (India time). Data: Open-Meteo.`;
}

async function messLine() {
  const menus = await loadMessMenus(weekStartOf());
  if (menus === null) return 'The mess menu is unavailable right now.';
  if (!menus.length) return 'No mess has published a menu yet. Moderators add it from the official notice on the Mess menu page.';
  const { day } = istNow();
  return menus
    .map(m => {
      const meals = mealsFor(m.menu, day);
      const list = meals ? MEALS.filter(meal => meals[meal]?.length).map(meal => `${MEAL_LABEL[meal]}: ${meals[meal].join(', ')}`).join('. ') : 'nothing listed for today';
      return `${m.mess} (${DAY_NAMES[day - 1] ?? 'today'}): ${list}.`;
    })
    .join(' ');
}

/**
 * The signed-in student's own Google Classroom: classes, work still to turn in
 * and recent announcements, read live with their own sealed token. A token
 * refresh is written to `cookies` so the reply can carry it.
 */
async function classroomLine(request: NextRequest, cookies: NextResponse, userId: string) {
  const result = await loadClassroom(request, cookies, userId);
  if (result.status === 'unconfigured') return 'Google Classroom is not set up on this site yet.';
  if (result.status === 'disconnected' || result.status === 'expired') return 'Your Google Classroom is not connected, or the connection expired. Connect it on the Classroom page (/classroom).';
  if (result.status !== 'ok') return 'Google Classroom could not be read just now.';
  const todo = result.work.filter(w => w.state !== 'done').slice(0, 15);
  const lines = [`Your Google Classroom (live): ${result.courses.length} classes: ${result.courses.map(c => c.name).join(', ') || 'none'}.`];
  lines.push(todo.length ? 'Work still to turn in:' : 'Nothing is waiting to be turned in.');
  for (const w of todo) {
    const due = w.due ? `, due ${w.due.slice(0, 16).replace('T', ' ')}` : ', no due date';
    lines.push(`- ${w.title} (${w.course})${due}${w.state === 'missing' ? ', overdue' : ''}`);
  }
  const news = result.announcements.slice(0, 4);
  if (news.length) lines.push('Recent announcements:');
  for (const a of news) lines.push(`- ${a.at.slice(0, 10)} ${a.course}: ${a.text.replace(/\s+/g, ' ').slice(0, 220)}`);
  return lines.join('\n');
}

/** Day (1 = Monday) and minute of the day in India. */
function istClock() {
  const d = new Date(Date.now() + 5.5 * 3_600_000);
  return { day: d.getUTCDay() || 7, minute: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
const hhmm = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'am' : 'pm'}`;

/** Free classrooms right now on both campuses, from timetables students shared. */
async function roomsLine() {
  const { day, minute } = istClock();
  if (day === 7 || minute < DAY_START || minute >= DAY_END) return 'It is outside class hours (Monday to Saturday, 8 am to 6 pm), so most rooms are free. The Free rooms page (/rooms) lets you pick a time to plan ahead.';
  const lines: string[] = [];
  for (const campus of ['62', '128'] as const) {
    const data = await loadCampusRooms(campus).catch(() => null);
    if (!data?.rooms.length) { lines.push(`Sector ${campus}: no rooms known yet (students fill this in by sharing their timetable on /rooms).`); continue; }
    const free = roomsAt(data.rooms, day, minute).filter(r => r.free).slice(0, 8);
    lines.push(`Sector ${campus}, free now: ${free.length ? free.map(r => `${r.room} (until ${r.freeUntil >= DAY_END ? 'end of day' : hhmm(r.freeUntil)})`).join(', ') : 'none known'}. Based on ${data.contributors} shared timetables; a room may still have an unshared class.`);
  }
  return lines.join('\n');
}

/** Where a teacher is teaching now and next, from shared timetables. */
async function teacherLine(message: string) {
  const name = message.replace(/\b(where|is|are|was|find|the|my|teacher|faculty|sir|ma'?am|madam|prof(essor)?|dr|mr|ms|mrs|class|now|today|right|teaching|kaha|hai|kahan)\b|[?.!,]/gi, ' ').trim();
  if (name.length < 3) return null;
  const { day, minute } = istClock();
  for (const campus of ['62', '128'] as const) {
    const data = await loadCampusRooms(campus).catch(() => null);
    const hit = data ? searchTeachers(data.teachers, name)[0] : null;
    if (!hit) continue;
    const at = teacherAt(hit, day, minute);
    return `${hit.name} (Sector ${campus}, from shared timetables): ${at.now ? `teaching in ${at.now.room} until ${hhmm(at.now.end)}` : 'not teaching right now'}${at.next ? `; next in ${at.next.room} at ${hhmm(at.next.start)}` : at.now ? '' : '; no more classes today'}. Office hours and leave are not known.`;
  }
  return `No teacher matching "${name.slice(0, 40)}" in the shared timetables yet. The Find a teacher tab on /rooms fills in as students share.`;
}

const CLASSROOM_WORDS = /\b(classroom|assignments?|homework|due|deadlines?|submit|submission|turn(ed)? in|announcements?|coursework|pending work)\b/;

type Own = { request: NextRequest; cookies: NextResponse; userId: string | null; myData: string };

/** Facts from live data the answer can use, chosen by what the question is about. */
async function gatherFacts(message: string, signedIn: boolean, own: Own) {
  const q = message.toLowerCase();
  const today = istYmd();
  const facts: string[] = [];
  const links: Link[] = [];
  // The student's own record and plans, sent from their browser for this question only.
  if (own.myData.trim()) {
    facts.push(`From your own record on this device:\n${own.myData.trim()}`);
    links.push({ label: 'My JIIT', href: '/portal' });
  }
  if (CLASSROOM_WORDS.test(q)) {
    facts.push(own.userId ? await classroomLine(own.request, own.cookies, own.userId) : 'Sign in to JIIT Toppers first, then connect Google Classroom, and I can read your assignments.');
    links.push({ label: 'Classroom', href: '/classroom' });
  }
  const cal = calendarAnswer(message, today);
  if (cal) {
    facts.push(cal);
    links.push({ label: 'JIIT calendar', href: '/calendar' });
  }
  if (/\b(free|empty|vacant|khali)\b.*\b(rooms?|class ?rooms?|labs?)\b|\brooms?\b.*\b(free|empty|vacant|khali)\b|\bstudy (space|spot)\b/.test(q)) {
    facts.push(await roomsLine());
    links.push({ label: 'Free rooms', href: '/rooms' });
  }
  if (/\b(where is|where's|kaha|kahan|find)\b.*\b(sir|ma'?am|madam|prof|professor|dr|teacher|faculty)\b|\b(sir|ma'?am|prof|dr)\b.*\b(where|kaha|kahan)\b/.test(q)) {
    const line = await teacherLine(message);
    if (line) { facts.push(line); links.push({ label: 'Find a teacher', href: '/rooms?tab=teachers' }); }
  }
  if (/\b(weather|rain|temperature|temp|hot|cold|fog|sunset|sunrise|morning|evening|night|mausam|barish)\b/.test(q)) {
    facts.push(await weatherLine());
  }
  if (/\b(mess|food|lunch|dinner|breakfast|snacks|khana|menu|canteen)\b/.test(q)) {
    facts.push(await messLine());
    links.push({ label: 'Mess menu', href: '/mess' });
  }
  if (/\b(festival|diwali|holi|eid|christmas)\b/.test(q) && !cal) {
    const fest = festivalOn(today);
    const next = nextFestival(today);
    if (fest) facts.push(`Today is ${fest.name}.`);
    else if (next) facts.push(`Next festival: ${next.festival.name} on ${next.date}.`);
  }
  // Notes, discussions, events and more that match the question's words.
  const words = q.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w));
  if (words.length && !cal) {
    const hits = (await searchContent(words.slice(0, 3).join(' '), signedIn)) ?? (words[0] ? await searchContent(words[0], signedIn) : null);
    for (const hit of (hits ?? []).slice(0, 4)) links.push({ label: hit.title, href: hit.href });
  }
  return { today, facts, links };
}

const SITE_MAP = [
  ...primaryNav.map(p => `${p.label} (${p.href}: ${p.description})`),
  'Dashboard (/dashboard)',
  'Settings (/settings)',
  "What's new (/changelog)",
  'Service status (/status)',
  'Contact (/contact)',
].join(', ');
const QUICK_ACTIONS = quickActions.filter(a => a.href.startsWith('/')).map(a => `${a.label} (${a.href})`).join('; ');

const STOP = new Set(['what', 'when', 'where', 'which', 'with', 'that', 'this', 'there', 'have', 'does', 'will', 'from', 'about', 'should', 'could', 'would', 'your', 'mine', 'today', 'tell', 'show', 'need', 'want', 'kya', 'hai', 'kab', 'please']);

/** Topper's instructions and JIIT context, shared by the hosted model and the on-device one. */
function systemPrompt(facts: string[], today: string, student: Student, voice: boolean) {
  const upcoming = upcomingEntries(today, 6).map(e => `${e.start}${e.end ? ` to ${e.end}` : ''}: ${e.title}`).join('\n');
  const who = [student.name ? `name ${student.name}` : null, student.branch ? `branch ${student.branch}` : null, student.semester ? `semester ${student.semester}` : null].filter(Boolean).join(', ');
  return [
    'You are Topper, the study owl of JIIT Toppers, a student workspace for JIIT Noida (Jaypee Institute of Information Technology). You are a patient tutor and a helpful senior.',
    'Help with any question a JIIT student may have: engineering mathematics, physics, chemistry, programming in any language, data structures and algorithms, electronics, biotechnology, economics, writing, interviews, careers, and campus life.',
    'For a problem to solve, work it out step by step, check the result, and end with the final answer clearly stated. For code, give correct, runnable code and explain the key idea. For a concept, explain it simply first, then with an example. Teach rather than only give answers: if it looks like graded work, still help, and make sure the student understands each step.',
    voice
      ? 'This is a spoken conversation: reply in at most 4 short spoken sentences, no markdown, no lists, no symbols that sound odd read aloud; spell out formulas in words. Ask a short follow-up question when it helps.'
      : 'Use Markdown: short paragraphs, numbered steps, **bold** for the final answer, fenced code blocks with a language. Keep simple questions short.',
    'For anything about JIIT itself, use the facts below; never invent dates, marks, attendance, placement numbers or rules. If you do not know a JIIT-specific fact, say so and point to the right page or the official notice.',
    who ? `The student: ${who}. Use their branch and semester to pick examples and subjects when relevant.` : '',
    `This site's pages (send students to the right one by its path): ${SITE_MAP}.`,
    `Things students can do here: ${QUICK_ACTIONS}.`,
    "When the facts include the student's own data (attendance, exams, marks, results, timetable, tasks, Google Classroom), answer from it directly and specifically: name the subjects, numbers and dates. It is their own data; never guess beyond it, and mention when it was last saved if it may be out of date.",
    `Today (India) is ${today}. Upcoming on the official JIIT calendar:\n${upcoming}`,
    facts.length ? `Live facts for this question:\n${facts.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}

async function askModel(provider: NonNullable<ReturnType<typeof llmProvider>>, message: string, history: Array<{ role: 'user' | 'assistant'; text: string }>, facts: string[], today: string, student: Student, voice: boolean) {
  const system = systemPrompt(facts, today, student, voice);
  const response = await fetch(provider.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${provider.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: provider.model,
      max_tokens: voice ? 300 : 1800,
      messages: [{ role: 'system', content: system }, ...history.slice(-12).map(t => ({ role: t.role, content: t.text })), { role: 'user', content: message }],
    }),
    signal: AbortSignal.timeout(voice ? 25_000 : 50_000),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

/**
 * Topper's answers. Questions about the student themself are answered from
 * their own data: attendance, datesheet, marks, results, timetable and tasks
 * sent from their browser with that question only, and their Google Classroom
 * read live with their own token. Date, weather, mess and content questions are answered
 * from live data (the JIIT calendar, Open-Meteo, published menus, the site's
 * own content). With a model gateway configured (see llmProvider) a language
 * model tutors on any study question and writes replies from those same
 * facts; without one the facts are returned directly. Nothing is stored.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'ORIGIN_NOT_ALLOWED' }, { status: 403 });
  const busy = { reply: 'Too many questions at once. Please try again in a minute.' };
  const crowded = await limitAddress('assistant', request, 400, 60_000, busy);
  if (crowded) return crowded;
  const user = (await getViewer()).user;
  const over = await limitCaller('assistant', request, user?.id, { account: 20, visitors: 60, windowMs: 60_000 }, busy);
  if (over) return over;
  const parsed = await parseBody(request, bodySchema, 120_000, 'INVALID_MESSAGE');
  if (!parsed.ok) return parsed.response;
  const { message, history = [], section = 'home', voice = false, myData = '' } = parsed.data;
  const signedIn = Boolean(user);
  const student: Student = { name: user?.name?.split(' ')[0] ?? null, branch: user?.branch?.name ?? null, semester: user?.currentSemester ?? null };
  const cookies = NextResponse.json({});
  const { today, facts, links } = await gatherFacts(message, signedIn, { request, cookies, userId: user?.id ?? null, myData });
  // Every reply carries a refreshed Classroom token cookie, if one was set.
  const send = (body: Record<string, unknown>) => {
    const response = NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
    for (const cookie of cookies.cookies.getAll()) response.cookies.set(cookie);
    return response;
  };

  const provider = llmProvider();
  if (provider) {
    try {
      const reply = await askModel(provider, message, history, facts, today, student, voice);
      if (reply) return send({ reply, mode: 'assistant_llm', links });
    } catch {
      // Fall through to the data-only answer.
    }
  }
  // No hosted model: send the facts, plus the context a model on the
  // student's own device can answer with (see lib/client/local-ai.ts).
  const reply = facts.length ? facts.join('\n\n') : buildLocalAssistantReply(message, section);
  return send({ reply, mode: 'assistant_local', links, needsModel: !facts.length, context: systemPrompt(facts, today, student, voice) });
}
