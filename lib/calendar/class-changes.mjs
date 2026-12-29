/**
 * One-off changes to the weekly timetable: a class cancelled on one date, moved
 * to another room or time that day, or an extra class. The weekly timetable is
 * never touched, so the next week is back to normal by itself. Pure functions.
 */
import { minutesOf, normaliseSlot, sortSlots } from '../timetable/timetable.mjs';

export const CLASS_CHANGES_KEY = 'jiit-toppers:class-changes:v1';
export const CHANGE_KINDS = ['cancelled', 'changed', 'extra'];
export const MAX_CHANGES = 60;
const DAY = 86_400_000;

const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toJSON()?.slice(0, 10) === value;
/** ISO weekday (1 = Monday) of a "YYYY-MM-DD" date. */
export const weekdayOf = ymd => ((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
export const addDays = (ymd, days) => new Date(Date.parse(`${ymd}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

const shape = { subject: 'Class', code: '', kind: 'lecture', room: '', teacher: '' };

/** Cleans one change, or says which field is wrong. `slots` is the weekly timetable it changes. */
export function normaliseChange(input, slots) {
  if (!input || !CHANGE_KINDS.includes(input.kind)) return { ok: false, field: 'kind', reason: 'Choose what changed.' };
  if (!isDate(input.date)) return { ok: false, field: 'date', reason: 'Choose the date.' };
  const id = typeof input.id === 'string' && /^[\w-]{1,40}$/.test(input.id) ? input.id : `${input.date}-${input.slotId ?? 'extra'}`.slice(0, 40);
  const base = { id, kind: input.kind, date: input.date };
  const slot = slots.find(entry => entry.id === input.slotId && entry.day === weekdayOf(input.date));
  if (input.kind !== 'extra' && !slot) return { ok: false, field: 'slotId', reason: 'Choose the class that changed.' };
  if (input.kind === 'cancelled') return { ok: true, change: { ...base, slotId: slot.id } };
  const result = normaliseSlot({ ...(slot ?? shape), ...(input.kind === 'extra' ? { subject: input.subject, teacher: input.teacher } : {}), id, day: weekdayOf(input.date), start: input.start, end: input.end, room: input.room });
  if (!result.ok) return { ok: false, field: { INVALID_TIME: 'start', END_BEFORE_START: 'end', NO_SUBJECT: 'subject' }[result.reason] ?? 'date', reason: { INVALID_TIME: 'Enter both times.', END_BEFORE_START: 'The class must end after it starts.', NO_SUBJECT: 'Enter the subject name.' }[result.reason] ?? 'That could not be read.' };
  const { start, end, room, subject, teacher } = result.slot;
  if (input.kind === 'changed' && start === slot.start && end === slot.end && room === slot.room) return { ok: false, field: 'room', reason: 'Change the room or the time.' };
  return { ok: true, change: input.kind === 'extra' ? { ...base, start, end, room, subject, teacher } : { ...base, slotId: slot.id, start, end, room } };
}

/** Whether a stored value is a list of changes this site wrote. Changes to classes since removed are allowed, and ignored later. */
export function isChangeList(value) {
  return Array.isArray(value) && value.length <= MAX_CHANGES && value.every(change => change && typeof change.id === 'string' && CHANGE_KINDS.includes(change.kind) && isDate(change.date)
    && (change.kind === 'extra' || typeof change.slotId === 'string')
    && (change.kind === 'cancelled' || (minutesOf(change.start) !== null && minutesOf(change.end) !== null && typeof change.room === 'string'))
    && (change.kind !== 'extra' || typeof change.subject === 'string'));
}

/** Every class on a date with its change, cancelled ones included, in time order. */
export function classesOn(slots, changes, ymd) {
  const today = changes.filter(change => change.date === ymd);
  const day = weekdayOf(ymd);
  const usual = slots.filter(slot => slot.day === day).map(slot => {
    const change = today.find(entry => entry.slotId === slot.id);
    if (!change) return slot;
    if (change.kind === 'cancelled') return { ...slot, change: 'cancelled' };
    return { ...slot, start: change.start, end: change.end, room: change.room, change: 'changed' };
  });
  const extra = today.filter(change => change.kind === 'extra').map(change => ({ ...shape, id: change.id, day, start: change.start, end: change.end, room: change.room, subject: change.subject, teacher: change.teacher ?? '', change: 'extra' }));
  return sortSlots([...usual, ...extra]);
}

/** The classes that will be held in the seven days from a date, as a week "now and next" can read. */
export function weekFrom(slots, changes, ymd) {
  return Array.from({ length: 7 }, (_, offset) => classesOn(slots, changes, addDays(ymd, offset))).flat().filter(slot => slot.change !== 'cancelled');
}

/** Changes still to come, soonest first; old ones are dropped when the list is saved. */
export const currentChanges = (changes, ymd) => changes.filter(change => change.date >= ymd).sort((a, b) => a.date.localeCompare(b.date));

/** Adds a change; a class has one change per date, so a newer one replaces it. */
export function saveChange(changes, change, ymd) {
  const others = currentChanges(changes, ymd).filter(entry => entry.id !== change.id && !(change.slotId && entry.slotId === change.slotId && entry.date === change.date));
  return [...others, change].sort((a, b) => a.date.localeCompare(b.date)).slice(0, MAX_CHANGES);
}
