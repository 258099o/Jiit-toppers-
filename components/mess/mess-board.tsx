'use client';

import Link from 'next/link';
import { rateLimitText } from '@/lib/client/api-errors.mjs';
import { SavedWhere } from '@/components/shell/saved-where';
import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CalendarDays, Clock, Coffee, Pencil, Soup, Table2, UtensilsCrossed } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { DAY_NAMES, MEALS, MEAL_LABEL, istNow, mealNow, mealsFor, type MessMenuBody } from '@/lib/mess/mess.mjs';
import type { PublishedMessMenu } from '@/lib/server/mess';
import { useNow } from '@/components/timetable/use-timetable';
import { MenuEditor, bodyFrom, draftFrom, type DraftMenu } from './menu-editor';

const CHOICE_KEY = 'jiit-toppers:mess-choice:v1';
const LOCAL_KEY = 'jiit-toppers:my-mess-menu:v1';
const isString = (value: unknown): value is string => typeof value === 'string';
const isBody = (value: unknown): value is MessMenuBody | null =>
  value === null || (typeof value === 'object' && Array.isArray((value as MessMenuBody).days) && (value as MessMenuBody).days.length <= 7);

const t12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

function addDaysYmd(ymd: string, delta: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function DayMealsGrid({ menu, day, today, currentMeal }: { menu: MessMenuBody; day: number; today: number; currentMeal: string | null }) {
  const meals = mealsFor(menu, day);
  return (
    <div className="cuisine-meals-grid">
      {MEALS.map(meal => {
        const items = meals?.[meal] ?? [];
        const time = menu.times?.[meal];
        const isLive = day === today && currentMeal === meal;
        return (
          <section key={meal} className={`cuisine-meal-card${isLive ? ' is-now' : ''}`} aria-labelledby={`cuisine-${meal}`}>
            <div className="cuisine-meal-head">
              <h3 id={`cuisine-${meal}`} className="cuisine-meal-title">
                <span className={`tb-status-dot${isLive ? ' is-live' : ''}`} aria-hidden="true" />
                {MEAL_LABEL[meal]}
                {isLive && <span className="cuisine-now-badge">Serving Now</span>}
              </h3>
              {time && (
                <span className="tb-menu-hours-pill">
                  <Clock size={12} aria-hidden="true" /> {t12(time.start)} – {t12(time.end)}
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
              <p className="small text-muted" style={{ margin: 0 }}>Not listed for this day.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Week({ menu, today }: { menu: MessMenuBody; today: number }) {
  return (
    <section className="stack stack-sm" aria-labelledby="mess-week">
      <h3 id="mess-week" className="h5">Full 7-day table</h3>
      <div className="mess-week-scroll" tabIndex={0} aria-label="Weekly menu table, scrolls sideways on small screens">
        <table className="mess-week">
          <thead><tr><th scope="col">Day</th>{MEALS.map(meal => <th key={meal} scope="col">{MEAL_LABEL[meal]}</th>)}</tr></thead>
          <tbody>
            {DAY_NAMES.map((name, i) => {
              const meals = mealsFor(menu, i + 1);
              return (
                <tr key={name} className={today === i + 1 ? 'is-today' : undefined}>
                  <th scope="row">{name.slice(0, 3)}</th>
                  {MEALS.map(meal => <td key={meal}>{meals?.[meal]?.length ? meals[meal].join(', ') : <span className="text-muted">—</span>}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function MessBoard({ menus, weekStart, canPublish }: { menus: PublishedMessMenu[] | null; weekStart: string; canPublish: boolean }) {
  const now = useNow();
  const [choice, setChoice] = useLocalStorageState<string>(CHOICE_KEY, '', isString);
  const [localMenu, setLocalMenu] = useLocalStorageState<MessMenuBody | null>(LOCAL_KEY, null, isBody);
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [showWeekTable, setShowWeekTable] = useState(false);
  const [editingLocal, setEditingLocal] = useState(false);
  const [draft, setDraft] = useState<DraftMenu>(() => draftFrom(null));

  const published = useMemo(() => (menus && menus.length > 0 ? menus : []), [menus]);

  const selectedPublished = useMemo(
    () => published.find(m => m.mess === choice) ?? published[0] ?? null,
    [published, choice],
  );

  const activeMenu = localMenu ?? selectedPublished?.menu ?? null;
  const activeMessName = localMenu ? 'My custom mess copy' : selectedPublished?.mess ?? 'No mess uploaded';

  const clock = now ? istNow(now) : { ymd: weekStart, day: 1, minute: 720 };
  const activeDay = pickedDay ?? clock.day;
  const activeYmd = addDaysYmd(weekStart, activeDay - 1);
  const dayMeals = activeMenu ? mealsFor(activeMenu, activeDay) : null;
  const hasMealsForDay = Boolean(dayMeals && MEALS.some(m => dayMeals[m].length > 0));
  const mealCount = dayMeals ? MEALS.filter(m => dayMeals[m].length > 0).length : 0;
  const currentState = now && activeMenu ? mealNow(activeMenu, now) : { day: clock.day, current: null, next: null };

  return (
    <div className="stack stack-lg">
      {/* Pulse-style 7-Day Date Strip */}
      <div className="cuisine-days" role="group" aria-label="Choose day of the week">
        {DAY_NAMES.map((name, idx) => {
          const dNum = idx + 1;
          const dateNum = addDaysYmd(weekStart, idx).slice(8, 10);
          const isSelected = activeDay === dNum;
          const isToday = clock.day === dNum;
          return (
            <button
              key={name}
              type="button"
              className={`cuisine-day-pill${isSelected ? ' is-active' : ''}${isToday ? ' is-today' : ''}`}
              aria-pressed={isSelected}
              onClick={() => setPickedDay(dNum)}
            >
              <span className="cuisine-day-abbr">{name.slice(0, 3)}</span>
              <strong className="cuisine-day-num">{dateNum}</strong>
            </button>
          );
        })}
      </div>

      {/* Daily Mess Schedule Header Bar (matches Pulse screenshot 1 cleanly) */}
      <div className="cuisine-schedule-bar">
        <div className="cuisine-schedule-left">
          <div className="cuisine-schedule-title-wrap">
            <span className="cuisine-eyebrow">DAILY MESS SCHEDULE</span>
            <h2 className="cuisine-section-title">Daily Menu</h2>
          </div>
          {published.length > 1 && selectedPublished ? (
            <label className="cuisine-hostel-select">
              <Building2 size={14} aria-hidden="true" />
              <select
                className="cuisine-select-native"
                value={selectedPublished.mess}
                onChange={e => setChoice(e.target.value)}
                aria-label="Choose hostel mess"
              >
                {published.map(m => (
                  <option key={m.id} value={m.mess}>
                    {m.mess}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="cuisine-hostel-chip">
              <Soup size={14} aria-hidden="true" /> {activeMessName}
            </span>
          )}
        </div>

        <div className="cuisine-schedule-meta">
          <span className="cuisine-meta-badge">All ({mealCount})</span>
          <span className="cuisine-meta-badge">
            <CalendarDays size={13} aria-hidden="true" /> {activeYmd}
          </span>
          {activeMenu && (
            <button
              type="button"
              className={`chip${showWeekTable ? ' is-active' : ''}`}
              onClick={() => setShowWeekTable(v => !v)}
              aria-pressed={showWeekTable}
            >
              <Table2 size={14} aria-hidden="true" /> Week table
            </button>
          )}
          <button
            type="button"
            className={`chip${editingLocal ? ' is-active' : ''}`}
            onClick={() => {
              setDraft(draftFrom(activeMenu));
              setEditingLocal(v => !v);
            }}
          >
            <Pencil size={13} aria-hidden="true" /> {localMenu ? 'Edit my copy' : 'Add / Customise'}
          </button>
        </div>
      </div>

      {selectedPublished?.notes && !localMenu && <p className="notice">{selectedPublished.notes}</p>}

      {editingLocal && (
        <form
          className="card stack"
          onSubmit={e => {
            e.preventDefault();
            const body = bodyFrom(draft);
            setLocalMenu(body.days.length ? body : null);
            setEditingLocal(false);
          }}
        >
          <div className="row-between">
            <h3 className="h5">Your custom mess menu</h3>
            {localMenu && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setLocalMenu(null);
                  setEditingLocal(false);
                }}
              >
                Clear custom copy
              </Button>
            )}
          </div>
          <SavedWhere what="Your custom menu" />
          <MenuEditor draft={draft} onChange={setDraft} idPrefix="local-mess" />
          <div className="row">
            <Button type="submit" variant="primary">Save menu</Button>
            <Button type="button" variant="ghost" onClick={() => setEditingLocal(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {/* Selected Day 2x2 Meals Grid OR clean "No Mess Menu Scheduled" card matching Pulse */}
      {activeMenu && hasMealsForDay ? (
        <DayMealsGrid
          menu={activeMenu}
          day={activeDay}
          today={clock.day}
          currentMeal={currentState.current?.meal ?? null}
        />
      ) : (
        <section className="cuisine-empty-card" aria-label="No mess menu scheduled">
          <span className="tb-line-empty-icon" aria-hidden="true">
            <UtensilsCrossed size={24} />
          </span>
          <h3>No Mess Menu Scheduled</h3>
          <p>
            Please select another date or check Annapurna Cafe.
          </p>
          <div className="tb-empty-actions">
            <Link href="/mess?tab=cafe" className="btn btn-brand btn-sm">
              <Coffee size={14} aria-hidden="true" /> Check Annapurna Cafe
            </Link>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => {
                setDraft(draftFrom(activeMenu));
                setEditingLocal(true);
              }}
            >
              <Pencil size={14} aria-hidden="true" /> Add mess menu
            </button>
          </div>
        </section>
      )}

      {showWeekTable && activeMenu && <Week menu={activeMenu} today={clock.day} />}

      {canPublish && <PublishForm weekStart={weekStart} existing={menus?.[0] ?? null} />}
    </div>
  );
}

const PROBLEMS: Record<string, string> = {
  FORBIDDEN: 'Only moderators can publish menus.',
  UNAUTHENTICATED: 'Sign in again to publish.',
  DATABASE_UNAVAILABLE: 'The database is unavailable. Try again shortly.',
  ORIGIN_NOT_ALLOWED: 'Publish from this site directly.',
};

function PublishForm({ weekStart, existing }: { weekStart: string; existing: PublishedMessMenu | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mess, setMess] = useState(existing?.mess ?? 'Annapurna Mess');
  const [week, setWeek] = useState(weekStart);
  const [sourceLabel, setSourceLabel] = useState(existing?.sourceLabel ?? '');
  const [sourceUrl, setSourceUrl] = useState(existing?.sourceUrl ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [draft, setDraft] = useState<DraftMenu>(() => draftFrom(existing?.menu ?? null));
  const [state, setState] = useState<{ busy: boolean; message: string; ok: boolean }>({ busy: false, message: '', ok: false });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = bodyFrom(draft);
    if (!body.days.length) { setState({ busy: false, ok: false, message: 'Add at least one item.' }); return; }
    setState({ busy: true, ok: false, message: '' });
    try {
      const response = await fetch('/api/mess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mess, weekStart: week, ...body, notes, sourceLabel, sourceUrl }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const issue = result.issues?.[0]?.message;
        setState({ busy: false, ok: false, message: rateLimitText(result) ?? PROBLEMS[result.error] ?? issue ?? 'The menu could not be published. Check the fields and try again.' });
        return;
      }
      setState({ busy: false, ok: true, message: response.status === 201 ? 'Published.' : 'Menu updated.' });
      router.refresh();
    } catch {
      setState({ busy: false, ok: false, message: 'Network error. Try again.' });
    }
  }

  if (!open) return <Button onClick={() => setOpen(true)} style={{ justifySelf: 'start' }}><Pencil size={15} aria-hidden="true" /> {existing ? 'Publish or update official menu' : 'Publish official menu'}</Button>;

  return (
    <form className="card stack" onSubmit={submit} aria-labelledby="mess-publish-title">
      <h2 id="mess-publish-title" className="h5">Publish official mess menu</h2>
      <p className="small text-muted">Copy items from the official notice. Publishing the same mess and week again replaces that menu.</p>
      <div className="form-grid two">
        <label className="field"><span className="field-label">Mess name</span><input className="input" value={mess} onChange={e => setMess(e.target.value)} required minLength={2} maxLength={80} placeholder="e.g. Annapurna Mess" /></label>
        <label className="field"><span className="field-label">Week starting (Monday)</span><input className="input" type="date" value={week} onChange={e => setWeek(e.target.value)} required /></label>
        <label className="field"><span className="field-label">Source name <span className="opt">optional</span></span><input className="input" value={sourceLabel} onChange={e => setSourceLabel(e.target.value)} maxLength={120} placeholder="e.g. Hostel office notice" /></label>
        <label className="field"><span className="field-label">Source link <span className="opt">optional</span></span><input className="input" type="url" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} maxLength={2048} placeholder="https://…" /></label>
      </div>
      <MenuEditor draft={draft} onChange={setDraft} idPrefix="publish-mess" />
      <label className="field"><span className="field-label">Note for students <span className="opt">optional</span></span><input className="input" value={notes} onChange={e => setNotes(e.target.value)} maxLength={300} placeholder="e.g. Special dinner on Friday" /></label>
      <p className={state.ok ? 'text-success small' : 'field-error'} role="status">{state.message}</p>
      <div className="row"><Button type="submit" variant="primary" loading={state.busy}>Publish menu</Button><Button variant="ghost" onClick={() => setOpen(false)}>Close</Button></div>
    </form>
  );
}
