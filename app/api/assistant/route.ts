import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { buildLocalAssistantReply } from '@/lib/ai-pet-bridge.mjs';
import { calendarAnswer } from '@/lib/assistant/calendar-answers.mjs';
import { festivalOn, istYmd, nextFestival } from '@/lib/calendar/festivals.mjs';
import { upcomingEntries } from '@/lib/calendar/jiit-calendar.mjs';
import { getViewer } from '@/lib/auth/viewer';
import { parseBody, sameOrigin } from '@/lib/http/api';
import { DAY_NAMES, istNow, MEAL_LABEL, MEALS, mealsFor, weekStartOf } from '@/lib/mess/mess.mjs';
import { allow } from '@/lib/server/ip-throttle';
import { loadMessMenus } from '@/lib/server/mess';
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
  })
  .strict();

type Link = { label: string; href: string };

/**
 * Which model gateway answers, if any: the Neon AI Gateway of this project's
 * branch (NEON_AI_GATEWAY_BASE_URL + NEON_AI_GATEWAY_TOKEN), or the Vercel AI
 * Gateway (AI_GATEWAY_API_KEY). AI_ASSISTANT_MODEL picks the model.
 */
function llmProvider() {
  const neonBase = process.env.NEON_AI_GATEWAY_BASE_URL?.trim().replace(/\/+$/, '');
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN?.trim();
  if (neonBase && neonToken) return { url: `${neonBase}/v1/chat/completions`, key: neonToken, model: process.env.AI_ASSISTANT_MODEL?.trim() || 'gemini-3-flash' };
  const vercelKey = process.env.AI_GATEWAY_API_KEY?.trim();
  const model = process.env.AI_ASSISTANT_MODEL?.trim();
  if (vercelKey && model) return { url: 'https://ai-gateway.vercel.sh/v1/chat/completions', key: vercelKey, model };
  return null;
}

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

/** Facts from live data the answer can use, chosen by what the question is about. */
async function gatherFacts(message: string, signedIn: boolean) {
  const q = message.toLowerCase();
  const today = istYmd();
  const facts: string[] = [];
  const links: Link[] = [];
  const cal = calendarAnswer(message, today);
  if (cal) {
    facts.push(cal);
    links.push({ label: 'JIIT calendar', href: '/calendar' });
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
    'Pages: My JIIT (/portal: live attendance, datesheet, results from the official portal), Timetable (/timetable), Mess menu (/mess), Calendar (/calendar), Academics (/academics: SGPA/CGPA calculators and forecast), Study Vault (/vault: moderated notes and PYQs), Exams (/exams: countdowns, revision plans), Careers (/careers), Campus (/campus), Community (/community), Hackathons (/hackathons), Settings (/settings).',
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
 * Topper's answers. Date, weather, mess and content questions are answered
 * from live data (the JIIT calendar, Open-Meteo, published menus, the site's
 * own content). With a model gateway configured (see llmProvider) a language
 * model tutors on any study question and writes replies from those same
 * facts; without one the facts are returned directly. Nothing is stored.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'ORIGIN_NOT_ALLOWED' }, { status: 403 });
  if (!allow('assistant', request, 20, 60_000)) return NextResponse.json({ error: 'RATE_LIMITED', reply: 'Too many questions in a minute. Take a breath and try again shortly.' }, { status: 429 });
  const parsed = await parseBody(request, bodySchema, 120_000, 'INVALID_MESSAGE');
  if (!parsed.ok) return parsed.response;
  const { message, history = [], section = 'home', voice = false } = parsed.data;
  const user = (await getViewer()).user;
  const signedIn = Boolean(user);
  const student: Student = { name: user?.name?.split(' ')[0] ?? null, branch: user?.branch?.name ?? null, semester: user?.currentSemester ?? null };
  const { today, facts, links } = await gatherFacts(message, signedIn);

  const provider = llmProvider();
  if (provider) {
    try {
      const reply = await askModel(provider, message, history, facts, today, student, voice);
      if (reply) return NextResponse.json({ reply, mode: 'assistant_llm', links }, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
      // Fall through to the data-only answer.
    }
  }
  // No hosted model: send the facts, plus the context a model on the
  // student's own device can answer with (see lib/client/local-ai.ts).
  const reply = facts.length ? facts.join(' ') : buildLocalAssistantReply(message, section);
  return NextResponse.json(
    { reply, mode: 'assistant_local', links, needsModel: !facts.length, context: systemPrompt(facts, today, student, voice) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
