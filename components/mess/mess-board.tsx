'use client';

import { SavedWhere } from '@/components/shell/saved-where';
import { useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarRange, ExternalLink, Pencil, Soup, UtensilsCrossed } from 'lucide-react';
import { EmptyState, formatDate } from '@/components/ui/display';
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

function minutesLabel(minutes: number) {
  if (minutes < 60) return `in ${minutes} min`;
  const h = Math.floor(minutes / 60);
  return h < 24 ? `in ${h} h${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `in ${Math.round(h / 24)} days`;
}

function Today({ menu }: { menu: MessMenuBody }) {
  const now = useNow();
  if (!now) return <div className="skeleton" style={{ height: 160 }} aria-hidden="true" />;
  const { day } = istNow(now);
  const { current, next } = mealNow(menu, now);
  const meals = mealsFor(menu, day);
  return (
    <section className="card stack" aria-labelledby="mess-today">
      <div className="row-between">
        <h2 id="mess-today" className="h5">Today · {DAY_NAMES[day - 1]}</h2>
        {current ? <span className="badge badge-accent">Serving {MEAL_LABEL[current.meal].toLowerCase()} until {current.end}</span>
          : next ? <span className="tiny text-muted">Next: {MEAL_LABEL[next.meal]} {next.dayOffset === 0 ? `at ${next.start}` : `on ${DAY_NAMES[next.day - 1]}`} ({minutesLabel(next.inMinutes)})</span> : null}
      </div>
      {!meals ? <p className="text-muted">No menu listed for today.</p> : (
        <div className="mess-meals">
          {MEALS.map(meal => (
            <div key={meal} className={`mess-meal${current?.meal === meal ? ' is-now' : ''}`}>
              <h3>{MEAL_LABEL[meal]}{menu.times?.[meal] && <span className="tiny text-muted"> {menu.times[meal]!.start}–{menu.times[meal]!.end}</span>}</h3>
              {meals[meal].length ? <ul>{meals[meal].map(item => <li key={item}>{item}</li>)}</ul> : <p className="tiny text-muted">Not listed</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Week({ menu }: { menu: MessMenuBody }) {
  const now = useNow();
  const today = now ? istNow(now).day : 0;
  return (
    <section className="stack stack-sm" aria-labelledby="mess-week">
      <h2 id="mess-week" className="h5">This week</h2>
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

/** A student's own copy of their mess menu, kept in this browser when nothing is published. */
function LocalMenu() {
  const [menu, setMenu] = useLocalStorageState<MessMenuBody | null>(LOCAL_KEY, null, isBody);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftMenu>(() => draftFrom(null));

  if (editing) {
    return (
      <form className="card stack" onSubmit={e => { e.preventDefault(); const body = bodyFrom(draft); setMenu(body.days.length ? body : null); setEditing(false); }}>
        <h2 className="h5">Your mess menu</h2>
        <p className="small text-muted">Copy it from the notice board in your mess. </p>
        <SavedWhere what="Your menu" />
        <MenuEditor draft={draft} onChange={setDraft} idPrefix="local-mess" />
        <div className="row"><Button type="submit" variant="primary">Save menu</Button><Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
      </form>
    );
  }
  if (!menu) {
    return (
      <EmptyState icon={UtensilsCrossed} title="No mess menu published yet" description="Moderators publish menus from the official notice. Until yours is up, you can keep your own copy here.">
        <Button variant="primary" onClick={() => { setDraft(draftFrom(null)); setEditing(true); }}><Pencil size={15} aria-hidden="true" /> Add your mess menu</Button>
      </EmptyState>
    );
  }
  return (
    <div className="stack stack-lg">
      <div className="row-between">
        <p className="small text-muted">Your own copy.</p>
        <Button size="sm" onClick={() => { setDraft(draftFrom(menu)); setEditing(true); }}><Pencil size={14} aria-hidden="true" /> Edit</Button>
      </div>
      <Today menu={menu} />
      <Week menu={menu} />
    </div>
  );
}

export function MessBoard({ menus, weekStart, canPublish }: { menus: PublishedMessMenu[] | null; weekStart: string; canPublish: boolean }) {
  const [choice, setChoice] = useLocalStorageState<string>(CHOICE_KEY, '', isString);
  const selected = useMemo(() => menus?.find(m => m.mess === choice) ?? menus?.[0] ?? null, [menus, choice]);

  return (
    <div className="stack stack-lg">
      {menus === null && <p className="notice notice-warning" role="status">Published menus can&rsquo;t be loaded on this deployment right now. Your own copy below still works.</p>}
      {selected ? (
        <>
          {menus!.length > 1 && (
            <label className="field" style={{ maxWidth: 360 }}>
              <span className="field-label">Mess</span>
              <select className="select" value={selected.mess} onChange={e => setChoice(e.target.value)}>
                {menus!.map(m => <option key={m.id} value={m.mess}>{m.mess}</option>)}
              </select>
            </label>
          )}
          <div className="mess-source small">
            <span><Soup size={14} aria-hidden="true" /> {selected.mess}</span>
            <span><CalendarRange size={14} aria-hidden="true" /> {selected.weekStart === weekStart ? 'This week’s menu' : `Menu published for the week of ${formatDate(selected.weekStart)}`}</span>
            {selected.sourceUrl && <a href={selected.sourceUrl} target="_blank" rel="noreferrer">{selected.sourceLabel || 'Source'} <ExternalLink size={12} aria-hidden="true" /></a>}
          </div>
          {selected.notes && <p className="notice">{selected.notes}</p>}
          <Today menu={selected.menu} />
          <Week menu={selected.menu} />
        </>
      ) : <LocalMenu />}
      {canPublish && <PublishForm weekStart={weekStart} existing={selected} />}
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
  const [mess, setMess] = useState(existing?.mess ?? '');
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
        setState({ busy: false, ok: false, message: PROBLEMS[result.error] ?? issue ?? 'The menu could not be published. Check the fields and try again.' });
        return;
      }
      setState({ busy: false, ok: true, message: response.status === 201 ? 'Published.' : 'Menu updated.' });
      router.refresh();
    } catch {
      setState({ busy: false, ok: false, message: 'Network error. Try again.' });
    }
  }

  if (!open) return <Button onClick={() => setOpen(true)} style={{ justifySelf: 'start' }}><Pencil size={15} aria-hidden="true" /> {existing ? 'Publish or update a menu' : 'Publish a menu'}</Button>;

  return (
    <form className="card stack" onSubmit={submit} aria-labelledby="mess-publish-title">
      <h2 id="mess-publish-title" className="h5">Publish a mess menu</h2>
      <p className="small text-muted">Copy items from the official notice. Publishing the same mess and week again replaces that menu. Adding a source link marks it verified.</p>
      <div className="form-grid two">
        <label className="field"><span className="field-label">Mess name</span><input className="input" value={mess} onChange={e => setMess(e.target.value)} required minLength={2} maxLength={80} placeholder="e.g. Sector 62, H4 mess" /></label>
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
