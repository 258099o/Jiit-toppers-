'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, CalendarDays, Clock, MapPin, Sparkles, User, UtensilsCrossed, X } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useJiitRecord, type JiitRecord } from '@/lib/client/jiit-record';
import { useNow, useTimetable } from '@/components/timetable/use-timetable';
import { slotsForDay, type TimetableSlot } from '@/lib/timetable/timetable.mjs';
import { mealNow, mealsFor, MEALS, MEAL_LABEL, type Meal, type MessMenuBody } from '@/lib/mess/mess.mjs';
import { entriesOn } from '@/lib/calendar/jiit-calendar.mjs';
import { istClock } from '@/lib/home/agenda.mjs';

type Menus = Array<{ mess: string; menu: MessMenuBody }> | null;
type Work = { id: string; course: string; title: string; due: string | null; link: string; state: 'done' | 'missing' | 'open' };

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const CAMPUS_KEY = 'jiit-toppers:rooms-campus:v1';
const SEEN_KEY = 'jiit-toppers:seen-results:v1';
const isCampus = (v: unknown): v is '62' | '128' => v === '62' || v === '128';
const isSeen = (v: unknown): v is string[] | null => v === null || (Array.isArray(v) && v.every(x => typeof x === 'string'));
const KIND = { lecture: 'Lecture', tutorial: 'Tutorial', lab: 'Lab' } as const;

const t12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const pct = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? null : n);
/** Under 75% is at risk; just over it is a warning, since one missed class can tip it. */
const tone = (p: number | null) => (p === null ? 'none' : p >= 80 ? 'good' : p >= 75 ? 'warn' : 'bad');
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The subject's attendance from the synced JIIT record, matched by code, then by name. */
function attendanceFor(record: JiitRecord | null, slot: TimetableSlot) {
  const subjects = record?.attendance?.subjects ?? [];
  const code = norm(slot.code);
  const name = norm(slot.subject);
  const hit = subjects.find(s => code && (norm(s.code) === code || norm(s.code).endsWith(code) || code.endsWith(norm(s.code))))
    ?? subjects.find(s => name && (norm(s.name) === name || norm(s.name).includes(name) || name.includes(norm(s.name))));
  if (!hit) return null;
  const now = pct(hit.percentage);
  // What skipping this one class would do: one more held, none more attended.
  const skip = hit.held !== null && hit.attended !== null ? (hit.attended / (hit.held + 1)) * 100 : null;
  return now === null ? null : { now, skipDrop: skip === null ? null : now - skip };
}

/** Everything the student can be told is new: marks and grades, as stable keys with a readable line. */
function resultLines(record: JiitRecord | null) {
  const lines: Array<{ key: string; text: string; kind: 'mark' | 'grade' }> = [];
  for (const row of record?.marks?.rows ?? []) {
    if (row.obtained === null) continue;
    lines.push({ key: `m|${row.code}|${row.exam}|${row.obtained}`, text: `${row.subject}, ${row.exam}: ${row.obtained}${row.full ? `/${row.full}` : ''}`, kind: 'mark' });
  }
  const cards = record?.gradeCards?.semesters ?? [];
  const latest = cards[cards.length - 1];
  for (const row of latest?.subjects ?? []) {
    if (!row.grade) continue;
    lines.push({ key: `g|${latest.code}|${row.code}|${row.grade}`, text: `Grade ${row.grade} in ${row.name}`, kind: 'grade' });
  }
  return lines;
}

/**
 * The starter page: today at a glance. Every part fills itself from what the
 * student already has (timetable, synced JIIT record, Classroom, mess menu),
 * and a part with nothing to say stays out of the way.
 */
export function TodayBoard({ menus }: { menus: Menus }) {
  const now = useNow();
  const record = useJiitRecord();
  const [slots] = useTimetable();
  const [campus, setCampus] = useLocalStorageState<'62' | '128'>(CAMPUS_KEY, '62', isCampus);
  const clock = now ? istClock(now.getTime()) : null;
  const today = clock?.iso ?? 1;
  const [picked, setPicked] = useState<number | null>(null);
  const day = picked ?? (today === 7 ? 1 : today);

  if (!now || !clock) return <div className="tb tb-skeleton" aria-hidden="true" />;
  const dateLabel = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const title = day === today ? 'Today’s schedule' : `${DAY_FULL[day - 1]}’s schedule`;

  return (
    <section className="tb" aria-labelledby="tb-title">
      <header className="tb-head">
        <div className="tb-head-copy">
          <p className="tb-date"><span className="tb-date-chip">{dateLabel}</span><span className="tb-campus" role="group" aria-label="Campus">{(['62', '128'] as const).map(c => <button key={c} type="button" aria-pressed={campus === c} onClick={() => setCampus(c)}>Sector {c}</button>)}</span></p>
          <h1 id="tb-title" className="tb-title">{title}</h1>
        </div>
        <div className="tb-days" role="group" aria-label="Show the schedule for">
          {DAYS.map((name, i) => (
            <button key={name} type="button" className={`tb-day${day === i + 1 ? ' is-active' : ''}${today === i + 1 ? ' is-today' : ''}`} aria-pressed={day === i + 1} onClick={() => setPicked(i + 1)}>
              {name}
            </button>
          ))}
        </div>
      </header>

      <NewResults record={record} />
      <DueSoon now={now} />

      <div className="tb-split">
        <AttendanceCard record={record} />
        <MessCard menus={menus} now={now} />
      </div>

      <DayTimeline slots={slots} record={record} day={day} today={today} now={now} />
    </section>
  );
}

function NewResults({ record }: { record: JiitRecord | null }) {
  const [seen, setSeen] = useLocalStorageState<string[] | null>(SEEN_KEY, null, isSeen);
  const lines = useMemo(() => resultLines(record), [record]);
  // The first time, everything already on record counts as seen: only later changes are news.
  useEffect(() => {
    if (seen === null && record) setSeen(lines.map(l => l.key));
  }, [seen, record, lines, setSeen]);
  const fresh = seen ? lines.filter(l => !seen.includes(l.key)) : [];
  if (!fresh.length) return null;
  return (
    <div className="tb-card tb-news" role="status">
      <span className="tb-news-icon" aria-hidden="true"><Sparkles size={20} /></span>
      <div className="tb-news-body">
        <strong>New {fresh.some(f => f.kind === 'grade') ? 'grades' : 'marks'} posted</strong>
        <ul className="tb-news-list">
          {fresh.slice(0, 6).map(f => <li key={f.key}><Award size={14} aria-hidden="true" /> {f.text}</li>)}
        </ul>
        <p className="small muted" style={{ margin: 0 }}>Spotted in your latest My JIIT sync.</p>
      </div>
      <div className="tb-news-actions">
        <Link href="/portal" className="btn btn-brand btn-sm">See marks <ArrowRight size={14} aria-hidden="true" /></Link>
        <button type="button" className="icon-btn" aria-label="Mark these as seen" onClick={() => setSeen(lines.map(l => l.key))}><X size={16} /></button>
      </div>
    </div>
  );
}

function DueSoon({ now }: { now: Date }) {
  const [work, setWork] = useState<Work[] | null>(null);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    fetch('/api/classroom', { signal: controller.signal }).then(r => (r.ok ? r.json() : null)).then((body: { status?: string; work?: Work[] } | null) => {
      if (live) setWork(body?.status === 'ok' && Array.isArray(body.work) ? body.work : []);
    }).catch(() => { if (live) setWork([]); });
    return () => { live = false; controller.abort(); };
  }, []);
  const t = now.getTime();
  const due = (work ?? [])
    .filter(w => w.state !== 'done' && w.due && (w.state === 'missing' || Date.parse(w.due) - t < 7 * 86_400_000))
    .sort((a, b) => Date.parse(a.due!) - Date.parse(b.due!))
    .slice(0, 4);
  if (!due.length) return null;
  return (
    <div className="tb-card tb-due">
      <h2 className="tb-card-title"><Clock size={17} aria-hidden="true" /> Due soon</h2>
      <ul className="tb-due-list">
        {due.map(w => {
          const left = Date.parse(w.due!) - t;
          const late = left < 0;
          const when = late ? 'Overdue' : left < 86_400_000 ? `Due in ${Math.max(1, Math.round(left / 3_600_000))} hr` : `Due ${new Date(w.due!).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`;
          return (
            <li key={w.id}>
              <a href={w.link} target="_blank" rel="noreferrer" className={`tb-due-item${late ? ' is-late' : ''}`}>
                <span className="tb-due-title">{w.title}</span>
                <span className="tb-due-meta">{w.course} · <strong>{when}</strong></span>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AttendanceCard({ record }: { record: JiitRecord | null }) {
  const subjects = record?.attendance?.subjects ?? [];
  if (!subjects.length) {
    return (
      <div className="tb-card tb-att tb-empty">
        <h2 className="tb-card-title">Subject attendance</h2>
        <p className="small muted" style={{ margin: 0 }}>Your attendance shows up here after My JIIT syncs.</p>
        <Link href="/portal" className="btn btn-soft btn-sm" style={{ justifySelf: 'start' }}>Open My JIIT</Link>
      </div>
    );
  }
  const held = subjects.reduce((s, x) => s + (x.held ?? 0), 0);
  const attended = subjects.reduce((s, x) => s + (x.attended ?? 0), 0);
  const overall = held ? (attended / held) * 100 : null;
  const below = subjects.filter(s => (pct(s.percentage) ?? 100) < 75).length;
  const r = 52;
  const c = 2 * Math.PI * r;
  const sorted = [...subjects].sort((a, b) => (pct(a.percentage) ?? 101) - (pct(b.percentage) ?? 101));
  return (
    <div className="tb-card tb-att">
      <div className="tb-card-row">
        <h2 className="tb-card-title">Subject attendance</h2>
        <Link href="/portal" className="small">Details</Link>
      </div>
      <div className="tb-att-top">
        <svg viewBox="0 0 120 120" className={`tb-ring tone-${tone(overall)}`} role="img" aria-label={`Overall attendance ${overall?.toFixed(1) ?? 'unknown'}%`}>
          <circle cx="60" cy="60" r={r} className="tb-ring-track" />
          <circle cx="60" cy="60" r={r} className="tb-ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - (overall ?? 0) / 100)} transform="rotate(-90 60 60)" />
          <text x="60" y="58" textAnchor="middle" className="tb-ring-num">{overall?.toFixed(1) ?? '—'}%</text>
          <text x="60" y="76" textAnchor="middle" className="tb-ring-label">overall</text>
        </svg>
        <p className="tb-att-sum">
          <span>{below ? <><strong className="text-danger">{below} subject{below === 1 ? '' : 's'}</strong> below 75%.</> : <strong className="text-success">Every subject at 75% or above.</strong>}</span>
          <span className="small muted"> {attended} of {held} classes attended.</span>
          <Link href="/timetable#leave" className="small">Plan a day off</Link>
        </p>
      </div>
      <ul className="tb-subjects">
        {sorted.map(s => {
          const p = pct(s.percentage);
          return (
            <li key={s.subjectId || s.code} className={`tb-subject tone-${tone(p)}`}>
              <span className="tb-subject-name" title={s.name}>{s.name}</span>
              <span className="tb-subject-pct">{p === null ? '—' : `${p.toFixed(1)}%`}</span>
              <span className="tb-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, p ?? 0)}%` }} /></span>
              <span className="tb-subject-count small muted">{s.attended ?? '–'}/{s.held ?? '–'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MessCard({ menus, now }: { menus: Menus; now: Date }) {
  const first = menus?.[0];
  const at = first ? mealNow(first.menu, now) : null;
  const auto: Meal = at?.current?.meal ?? at?.next?.meal ?? 'lunch';
  const [meal, setMeal] = useState<Meal | null>(null);
  const shown = meal ?? auto;
  if (!first || !at) {
    return (
      <div className="tb-card tb-mess tb-empty">
        <h2 className="tb-card-title"><UtensilsCrossed size={17} aria-hidden="true" /> Mess menu</h2>
        <p className="small muted" style={{ margin: 0 }}>This week’s menu isn’t up yet.</p>
        <Link href="/mess" className="btn btn-soft btn-sm" style={{ justifySelf: 'start' }}>Open mess</Link>
      </div>
    );
  }
  const day = at.current ? at.day : at.next?.dayOffset === 0 ? at.next.day : at.day;
  const items = mealsFor(first.menu, day)?.[shown] ?? [];
  const time = first.menu.times?.[shown];
  return (
    <div className="tb-card tb-mess">
      <div className="tb-card-row">
        <h2 className="tb-card-title"><UtensilsCrossed size={17} aria-hidden="true" /> {first.mess}</h2>
        <Link href="/mess" className="small">Full menu</Link>
      </div>
      <div className="tb-meals" role="group" aria-label="Meal">
        {MEALS.map(m => (
          <button key={m} type="button" className={`tb-meal${shown === m ? ' is-active' : ''}`} aria-pressed={shown === m} onClick={() => setMeal(m)}>
            {MEAL_LABEL[m]}{at.current?.meal === m && <span className="tb-live" aria-label="now" />}
          </button>
        ))}
      </div>
      <div className="tb-menu">
        {time && <p className="tb-menu-time"><Clock size={14} aria-hidden="true" /> {t12(time.start)} to {t12(time.end)}</p>}
        {items.length ? (
          <ul className="tb-dishes">{items.map(item => <li key={item}>{item}</li>)}</ul>
        ) : <p className="small muted" style={{ margin: 0 }}>Nothing listed for {MEAL_LABEL[shown].toLowerCase()}.</p>}
      </div>
    </div>
  );
}

function DayTimeline({ slots, record, day, today, now }: { slots: TimetableSlot[]; record: JiitRecord | null; day: number; today: number; now: Date }) {
  const list = slotsForDay(slots, day);
  const minute = istClock(now.getTime()).minute;
  // The date of the picked day this week, to check the JIIT calendar for a holiday.
  const offset = today === 7 ? day : day - today;
  const ymd = istClock(now.getTime() + offset * 86_400_000).ymd;
  const off = entriesOn(ymd).find(e => e.kind === 'holiday' || e.kind === 'break');
  return (
    <div className="tb-card tb-line">
      <div className="tb-card-row">
        <h2 className="tb-card-title"><CalendarDays size={17} aria-hidden="true" /> {DAY_FULL[day - 1]}’s classes</h2>
        <Link href="/timetable?tab=week" className="small">Edit timetable</Link>
      </div>
      {off && <p className="tb-off">No classes: {off.title}. This is your usual {DAY_FULL[day - 1]}.</p>}
      {!list.length ? (
        <p className="small muted" style={{ margin: 0 }}>
          {slots.length ? `No classes on ${DAY_FULL[day - 1]}.` : 'Add your timetable once and every day shows up here.'}{' '}
          {!slots.length && <Link href="/timetable?tab=week">Add classes</Link>}
        </p>
      ) : (
        <ol className={`tb-slots${off ? ' is-off' : ''}`}>
          {list.map(slot => {
            const live = !off && day === today && minute >= toMin(slot.start) && minute < toMin(slot.end);
            const past = !off && day === today && minute >= toMin(slot.end);
            const att = attendanceFor(record, slot);
            return (
              <li key={slot.id} className={`tb-slot kind-${slot.kind}${live ? ' is-live' : ''}${past ? ' is-past' : ''}`}>
                <div className="tb-slot-top">
                  <span className="tb-slot-time"><Clock size={14} aria-hidden="true" /> {t12(slot.start)} – {t12(slot.end)}</span>
                  <span className="tb-kind">{KIND[slot.kind]}</span>
                  {live && <span className="tb-now">Now</span>}
                  {att && <span className={`tb-att-pill tone-${tone(att.now)}`} title={att.skipDrop !== null ? `Skipping this class takes ${slot.subject} to ${(att.now - att.skipDrop).toFixed(1)}%` : undefined}>{att.now.toFixed(1)}%{att.skipDrop !== null && !past && <span className="tb-skip"> skip: −{att.skipDrop.toFixed(1)}%</span>}</span>}
                </div>
                <strong className="tb-slot-subject">{slot.subject}</strong>
                {slot.code && <span className="tb-slot-code">{slot.code}</span>}
                <div className="tb-slot-meta">
                  {slot.room && <span><MapPin size={13} aria-hidden="true" /> {slot.room}</span>}
                  {slot.teacher && <span><User size={13} aria-hidden="true" /> {slot.teacher}</span>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
