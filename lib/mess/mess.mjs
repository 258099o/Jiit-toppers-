/**
 * Mess menu: the shape moderators publish, validation, and "what's being served
 * now" in India Standard Time. Pure ESM so the Node test runner can import it.
 *
 * A menu covers one mess for one week (Monday start). Each day lists the items
 * for each meal; serving times are optional and only shown when published.
 */
import { z } from 'zod';

export const MEALS = /** @type {const} */ (['breakfast', 'lunch', 'snacks', 'dinner']);
export const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Snacks', dinner: 'Dinner' };
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const IST_OFFSET_MINUTES = 330;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const toMinutes = (time) => {
  const match = TIME.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};
const pad = (n) => String(n).padStart(2, '0');

/** Calendar date, ISO weekday (1 = Monday) and minute of day in India, whatever the server's time zone. */
export function istNow(date = new Date()) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60_000);
  return {
    ymd: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`,
    day: ((shifted.getUTCDay() + 6) % 7) + 1,
    minute: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

/** The Monday ("YYYY-MM-DD") of the week containing `date` in India. */
export function weekStartOf(date = new Date()) {
  const { ymd, day } = istNow(date);
  const monday = new Date(`${ymd}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (day - 1));
  return monday.toISOString().slice(0, 10);
}

/** Splits pasted text ("Poha, Tea\nBanana") into clean, de-duplicated items. */
export function splitItems(text) {
  const seen = new Set();
  const items = [];
  for (const raw of String(text ?? '').split(/[\n,;•]+/)) {
    const item = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    items.push(item);
    if (items.length >= 20) break;
  }
  return items;
}

const item = z.string().trim().min(1).max(60);
const mealItems = z.array(item).max(20).default([]);
const window = z.object({
  start: z.string().regex(TIME, 'Use 24-hour time like 07:30'),
  end: z.string().regex(TIME, 'Use 24-hour time like 09:30'),
}).strict().refine(value => toMinutes(value.end) > toMinutes(value.start), 'The meal must end after it starts');

const daySchema = z.object({
  day: z.number().int().min(1).max(7),
  meals: z.object({ breakfast: mealItems, lunch: mealItems, snacks: mealItems, dinner: mealItems }).strict(),
}).strict();

const optionalText = (max) => z.string().trim().max(max).nullable().optional().transform(value => value || null);
const sourceUrl = z.union([z.literal(''), z.null(), z.string().trim().max(2048).refine(value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}, 'Enter a full http(s) link')]).optional().transform(value => value || null);

/** What a moderator submits to publish (or replace) one mess's menu for one week. */
export const messMenuSchema = z.object({
  mess: z.string().trim().min(2).max(80),
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').refine(value => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.getUTCDay() === 1 && date.toISOString().startsWith(value);
  }, 'The week must start on a Monday'),
  days: z.array(daySchema).min(1).max(7).refine(days => new Set(days.map(d => d.day)).size === days.length, 'Each day can appear once')
    .refine(days => days.some(d => MEALS.some(meal => d.meals[meal].length > 0)), 'Add at least one item'),
  times: z.object({ breakfast: window.nullable().optional(), lunch: window.nullable().optional(), snacks: window.nullable().optional(), dinner: window.nullable().optional() }).strict().optional(),
  notes: optionalText(300),
  sourceLabel: optionalText(120),
  sourceUrl,
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('PUBLISHED'),
}).strict();

/** The meals listed for one weekday, or null when that day is not in the menu. */
export function mealsFor(menu, day) {
  return menu.days.find(entry => entry.day === day)?.meals ?? null;
}

/**
 * Which meal is being served now and which comes next, using the published
 * serving times. Without times the answer is unknown, so both are null.
 */
export function mealNow(menu, date = new Date()) {
  const { day, minute } = istNow(date);
  const times = menu.times ?? {};
  const timed = MEALS.filter(meal => times[meal]).map(meal => ({ meal, start: toMinutes(times[meal].start), end: toMinutes(times[meal].end) }))
    .sort((a, b) => a.start - b.start);
  if (timed.length === 0) return { day, current: null, next: null };
  const served = (d, meal) => (mealsFor(menu, d)?.[meal]?.length ?? 0) > 0;

  const current = timed.find(t => t.start <= minute && minute < t.end && served(day, t.meal)) ?? null;
  let next = null;
  for (let offset = 0; offset < 7 && !next; offset += 1) {
    const d = ((day - 1 + offset) % 7) + 1;
    const found = timed.find(t => (offset > 0 || t.start > minute) && served(d, t.meal));
    if (found) next = { meal: found.meal, day: d, dayOffset: offset, inMinutes: offset * 1440 + found.start - minute, start: times[found.meal].start };
  }
  return { day, current: current && { meal: current.meal, end: times[current.meal].end }, next };
}
