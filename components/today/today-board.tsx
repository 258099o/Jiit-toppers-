'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSlidingTrain } from '@/components/ui/tabs';
import { useClassroomData } from '@/components/classroom/classroom-provider';
import { ArrowRight, Award, CalendarDays, ChevronRight, Clock, MapPin, Sparkles, User, UtensilsCrossed, X } from 'lucide-react';
import { BatchOffer } from '@/components/timetable/batch-timetable';
import { ArcReactorAttendance } from '@/components/today/arc-reactor-attendance';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { useJiitRecord, type JiitRecord } from '@/lib/client/jiit-record';
import { useNow, useTimetable } from '@/components/timetable/use-timetable';
import { slotsForDay, type TimetableSlot } from '@/lib/timetable/timetable.mjs';
import { mealNow, mealsFor, MEALS, MEAL_LABEL, type Meal, type MessMenuBody } from '@/lib/mess/mess.mjs';
import { entriesOn } from '@/lib/calendar/jiit-calendar.mjs';
import { istClock } from '@/lib/home/agenda.mjs';
import { CAMPUS_STORAGE_KEY } from '@/lib/study/campuses.mjs';

type Menus = Array<{ mess: string; menu: MessMenuBody }> | null;

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_FULL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SEEN_KEY = 'jiit-toppers:seen-results:v1';
const LOCAL_MESS_KEY = 'jiit-toppers:my-mess-menu:v1';
const isCampus = (v: unknown): v is '62' | '128' => v === '62' || v === '128';
const isSeen = (v: unknown): v is string[] | null => v === null || (Array.isArray(v) && v.every(x => typeof x === 'string'));
const isMessBody = (v: unknown): v is MessMenuBody | null =>
  v === null || (typeof v === 'object' && Array.isArray((v as MessMenuBody).days) && (v as MessMenuBody).days.length <= 7);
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
export function TodayBoard({ menus, signedIn = false, batch = null }: { menus: Menus; signedIn?: boolean; batch?: string | null }) {
  const now = useNow();
  const record = useJiitRecord();
  const [slots] = useTimetable();
  const [campus, setCampus] = useLocalStorageState<'62' | '128'>(CAMPUS_STORAGE_KEY, '62', isCampus);
  const clock = now ? istClock(now.getTime()) : null;
  const today = clock?.iso ?? 1;
  const [picked, setPicked] = useState<number | null>(null);
  const day = picked ?? today;
  const campusRef = useRef<HTMLSpanElement | null>(null);
  const campusTrainRef = useRef<HTMLSpanElement | null>(null);
  const daysRef = useRef<HTMLDivElement | null>(null);
  const daysTrainRef = useRef<HTMLSpanElement | null>(null);

  useSlidingTrain(campusRef, campusTrainRef, '[aria-pressed="true"]', campus);
  useSlidingTrain(daysRef, daysTrainRef, '.is-active', day);

  if (!now || !clock) {
    return (
      <section className="tb" aria-hidden="true">
        <div className="tb-head">
          <div className="tb-head-copy stack stack-sm" style={{ flex: 1 }}>
            <div className="skeleton" style={{ width: 170, height: 28, borderRadius: 999 }} />
            <div className="skeleton" style={{ width: '58%', height: 32, borderRadius: 10 }} />
          </div>
          <div className="skeleton" style={{ width: 260, height: 40, borderRadius: 14 }} />
        </div>
        <div className="tb-card stack" style={{ padding: 20 }}>
          <div className="skeleton" style={{ width: 210, height: 22 }} />
          <div className="skeleton" style={{ width: '100%', height: 150, borderRadius: 18 }} />
        </div>
        <div className="tb-split tb-split-balanced">
          <div className="tb-card stack" style={{ padding: 18 }}>
            <div className="skeleton" style={{ width: 140, height: 20 }} />
            <div className="skeleton" style={{ width: '100%', height: 110, borderRadius: 14 }} />
          </div>
          <div className="tb-card stack" style={{ padding: 18 }}>
            <div className="skeleton" style={{ width: 160, height: 20 }} />
            <div className="skeleton" style={{ width: '100%', height: 110, borderRadius: 14 }} />
          </div>
        </div>
      </section>
    );
  }
  const dateLabel = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const title = `${DAY_FULL[day - 1]}’s schedule`;

  return (
    <section className="tb" aria-labelledby="tb-title">
      <header className="tb-head">
        <div className="tb-head-copy">
          <p className="tb-date"><span className="tb-date-chip">{dateLabel}</span><span ref={campusRef} className="tb-campus" role="group" aria-label="Campus"><span ref={campusTrainRef} className="tb-train tb-campus-train" aria-hidden="true" />{(['62', '128'] as const).map(c => <button key={c} type="button" aria-pressed={campus === c} onClick={() => setCampus(c)}>Sector {c}</button>)}</span></p>
          <h1 id="tb-title" className="tb-title">{title}</h1>
        </div>
        <div ref={daysRef} className="tb-days" role="group" aria-label="Show the schedule for">
          <span ref={daysTrainRef} className="tb-train tb-days-train" aria-hidden="true" />
          {DAYS.map((name, i) => (
            <button key={name} type="button" className={`tb-day${day === i + 1 ? ' is-active' : ''}${today === i + 1 ? ' is-today' : ''}`} aria-pressed={day === i + 1} onClick={() => setPicked(i + 1)}>
              {name}
            </button>
          ))}
        </div>
      </header>

      <NewResults record={record} />
      <DueSoon now={now} />

      <ArcReactorAttendance record={record} />

      <div className="tb-split tb-split-balanced">
        <MessCard menus={menus} day={day} today={today} now={now} />
        <DayTimeline slots={slots} record={record} day={day} today={today} now={now} offer={!slots.length && signedIn ? <BatchOffer key={batch ?? ''} batch={batch} /> : null} />
      </div>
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
  const { data } = useClassroomData();
  const work = data.status === 'ok' ? data.work : [];
  const t = now.getTime();
  const due = work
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

function MessCard({ menus, day, today, now }: { menus: Menus; day: number; today: number; now: Date }) {
  const [localMenu] = useLocalStorageState<MessMenuBody | null>(LOCAL_MESS_KEY, null, isMessBody);
  const [meal, setMeal] = useState<Meal | null>(null);

  const source = menus?.[0] ?? (localMenu ? { mess: 'My Mess', menu: localMenu } : null);
  const offset = day === today ? 0 : today === 7 ? day : day - today;
  const targetDateLabel = new Date(now.getTime() + offset * 86_400_000).toLocaleDateString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

  const dayMeals = source ? mealsFor(source.menu, day) : null;
  const hasAnyItem = Boolean(dayMeals && MEALS.some(m => dayMeals[m].length > 0));

  if (!source || !hasAnyItem) {
    return (
      <div className="tb-card tb-mess tb-mess-is-empty">
        <div className="tb-card-row">
          <div>
            <h2 className="tb-card-title">
              <UtensilsCrossed size={17} aria-hidden="true" /> Mess Menu
            </h2>
            <p className="tb-mess-sub">
              {day === today ? "Today's Schedule" : `${DAY_FULL[day - 1]}'s Menu`} · {targetDateLabel}
            </p>
          </div>
          <Link href="/mess" className="tb-full-menu-pill">
            Full Menu <ChevronRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <div className="tb-line-empty">
          <span className="tb-line-empty-icon" aria-hidden="true">
            <UtensilsCrossed size={22} />
          </span>
          <strong>No Mess Menu Scheduled</strong>
          <p className="tb-line-empty-copy">
            No menu is uploaded for {DAY_FULL[day - 1]} yet. Check campus cafe items or add your own copy.
          </p>
          <div className="tb-empty-actions">
            <Link href="/mess?tab=cafe" className="btn btn-brand btn-sm">
              Check Cafe Menu <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link href="/mess" className="btn btn-soft btn-sm">
              Add menu
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const at = mealNow(source.menu, now);
  const auto: Meal = at.current?.meal ?? at.next?.meal ?? 'lunch';
  const shown = meal ?? auto;
  const items = dayMeals?.[shown] ?? [];
  const time = source.menu.times?.[shown];
  const otherMeals = MEALS.filter(m => m !== shown);

  return (
    <div className="tb-card tb-mess">
      <div className="tb-card-row">
        <div>
          <h2 className="tb-card-title">
            <UtensilsCrossed size={17} aria-hidden="true" /> {source.mess} Menu
          </h2>
          <p className="tb-mess-sub">
            {day === today ? "Today's Schedule" : `${DAY_FULL[day - 1]}'s Menu`} · {targetDateLabel}
          </p>
        </div>
        <Link href="/mess" className="tb-full-menu-pill">
          Full Menu <ChevronRight size={14} aria-hidden="true" />
        </Link>
      </div>

      <div className="tb-meals" role="group" aria-label="Meal">
        {MEALS.map(m => (
          <button
            key={m}
            type="button"
            className={`tb-meal${shown === m ? ' is-active' : ''}`}
            aria-pressed={shown === m}
            onClick={() => setMeal(m)}
          >
            {MEAL_LABEL[m]}
            {day === today && at.current?.meal === m && <span className="tb-live" aria-label="now" />}
          </button>
        ))}
      </div>

      <div className="tb-menu">
        <div className="tb-menu-head">
          <span className="tb-menu-hours-label">
            <span className={`tb-status-dot${day === today && at.current?.meal === shown ? ' is-live' : ''}`} aria-hidden="true" />
            {MEAL_LABEL[shown]} Hours:
          </span>
          {time && (
            <span className="tb-menu-hours-pill">
              {t12(time.start)} – {t12(time.end)}
            </span>
          )}
        </div>
        {items.length ? (
          <ul className="tb-dishes">
            {items.map(item => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            Nothing listed for {MEAL_LABEL[shown].toLowerCase()}.
          </p>
        )}
      </div>

      {/* Balanced day overview of the other 3 meals so Mess fills comfortably beside Schedule */}
      <div className="tb-other-meals" aria-label={`${DAY_FULL[day - 1]} other meals`}>
        {otherMeals.map(m => {
          const list = dayMeals?.[m] ?? [];
          const w = source.menu.times?.[m];
          return (
            <button key={m} type="button" className="tb-other-meal-row" onClick={() => setMeal(m)}>
              <span className="tb-other-meal-left">
                <strong>{MEAL_LABEL[m]}</strong>
                {w && <span className="tb-other-meal-time">{t12(w.start)}</span>}
              </span>
              <span className="tb-other-meal-items truncate">
                {list.length ? list.join(', ') : 'Not listed'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DayTimeline({ slots, record, day, today, now, offer }: { /** Shown above the empty state: a classmate's timetable to use. */ offer: ReactNode; slots: TimetableSlot[]; record: JiitRecord | null; day: number; today: number; now: Date }) {
  const list = slotsForDay(slots, day);
  const minute = istClock(now.getTime()).minute;
  // The date of the picked day this week, to check the JIIT calendar for a holiday.
  const offset = day === today ? 0 : today === 7 ? day : day - today;
  const ymd = istClock(now.getTime() + offset * 86_400_000).ymd;
  const off = entriesOn(ymd).find(e => e.kind === 'holiday' || e.kind === 'break');
  return (
    <div className="tb-card tb-line">
      <div className="tb-card-row">
        <h2 className="tb-card-title"><CalendarDays size={17} aria-hidden="true" /> {DAY_FULL[day - 1]}’s classes</h2>
        <Link href="/timetable?tab=week" className="link-arrow small">Edit timetable</Link>
      </div>
      {off && <p className="tb-off">No classes: {off.title}. This is your usual {DAY_FULL[day - 1]}.</p>}
      {offer}
      {!list.length ? (
        <div className="tb-line-empty">
          <span className="tb-line-empty-icon" aria-hidden="true">
            <CalendarDays size={22} />
          </span>
          <strong>
            {slots.length ? `No classes on ${DAY_FULL[day - 1]}` : 'No timetable uploaded yet'}
          </strong>
          <p className="tb-line-empty-copy">
            {slots.length
              ? `Enjoy your break on ${DAY_FULL[day - 1]} — switch days above or edit your weekly schedule anytime.`
              : 'Add your weekly classes once and every lecture, lab, room, and live attendance skip impact appears here.'}
          </p>
          <Link href="/timetable?tab=week" className="btn btn-brand btn-sm">
            {slots.length ? 'Edit timetable' : 'Add or Import Timetable'} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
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
