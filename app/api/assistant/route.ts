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
    message: z.string().trim().min(1).max(500),
    history: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(2000) }).strict()).max(12).optional(),
    section: z.string().max(40).optional(),
  })
  .strict();

type Link = { label: string; href: string };

const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';
const llmConfigured = () => Boolean(process.env.AI_GATEWAY_API_KEY && process.env.AI_ASSISTANT_MODEL);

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

async function askModel(message: string, history: Array<{ role: 'user' | 'assistant'; text: string }>, facts: string[], today: string) {
  const upcoming = upcomingEntries(today, 6).map(e => `${e.start}${e.end ? ` to ${e.end}` : ''}: ${e.title}`).join('\n');
  const system = [
    'You are Topper, the friendly study owl of JIIT Toppers, a student workspace for JIIT Noida (Jaypee Institute of Information Technology).',
    'Answer briefly (at most 4 sentences), in plain words. Use the facts below; never invent dates, marks, placement numbers or policies. If you do not know, say so and point to the right page.',
    'Pages: My JIIT (/portal: live attendance, datesheet, results from the official portal), Timetable (/timetable), Mess menu (/mess), Calendar (/calendar), Academics (/academics: SGPA/CGPA calculators and forecast), Study Vault (/vault: moderated notes and PYQs), Exams (/exams: countdowns, revision plans), Careers (/careers), Campus (/campus), Community (/community), Hackathons (/hackathons), Settings (/settings).',
    `Today (India) is ${today}. Upcoming on the official JIIT calendar:\n${upcoming}`,
    facts.length ? `Live facts for this question:\n${facts.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
  const response = await fetch(GATEWAY_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.AI_GATEWAY_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.AI_ASSISTANT_MODEL,
      max_tokens: 350,
      messages: [{ role: 'system', content: system }, ...history.slice(-8).map(t => ({ role: t.role, content: t.text })), { role: 'user', content: message }],
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() || null;
}

/**
 * Topper's answers. Date, weather, mess and content questions are answered
 * from live data (the JIIT calendar, Open-Meteo, published menus, the site's
 * own content). With AI_GATEWAY_API_KEY and AI_ASSISTANT_MODEL set, a language
 * model writes the reply from those same facts; without them the facts are
 * returned directly. Nothing is stored.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'ORIGIN_NOT_ALLOWED' }, { status: 403 });
  if (!allow('assistant', request, 20, 60_000)) return NextResponse.json({ error: 'RATE_LIMITED', reply: 'Too many questions in a minute. Take a breath and try again shortly.' }, { status: 429 });
  const parsed = await parseBody(request, bodySchema, 16_000, 'INVALID_MESSAGE');
  if (!parsed.ok) return parsed.response;
  const { message, history = [], section = 'home' } = parsed.data;
  const signedIn = Boolean((await getViewer()).user);
  const { today, facts, links } = await gatherFacts(message, signedIn);

  if (llmConfigured()) {
    try {
      const reply = await askModel(message, history, facts, today);
      if (reply) return NextResponse.json({ reply, mode: 'assistant_llm', links }, { headers: { 'Cache-Control': 'no-store' } });
    } catch {
      // Fall through to the data-only answer.
    }
  }
  const reply = facts.length ? facts.join(' ') : buildLocalAssistantReply(message, section);
  return NextResponse.json({ reply, mode: 'assistant_local', links }, { headers: { 'Cache-Control': 'no-store' } });
}
