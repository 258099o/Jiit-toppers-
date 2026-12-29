'use client';

import Link from 'next/link';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarPlus, Download, FileUp, MapPin, Pencil, Plus, Trash2, TriangleAlert, Upload, UserRound } from 'lucide-react';
import { EmptyState } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { useConfirm } from '@/components/ui/confirm';
import { useAttendanceSnapshot } from '@/lib/client/portal-store';
import {
  DAYS, MAX_SLOTS, detectClashes, isoDay, minutesOf, normaliseSlot, parseTimetableCsv, slotsForDay, sortSlots, toCsv, toIcs,
  type SlotKind, type TimetableSlot,
} from '@/lib/timetable/timetable.mjs';
import { addDays, classesOn, type DatedSlot } from '@/lib/calendar/class-changes.mjs';
import { ClassChanges } from './class-changes';
import { NextClassCard } from './next-class-card';
import { ShareTimetableButton } from './share-timetable';
import { KIND_LABEL, format12, localYmd, useClassChanges, useNow, useTimetable } from './use-timetable';

const PROBLEM: Record<string, string> = {
  INVALID: 'That row could not be read.',
  INVALID_DAY: 'Choose a day of the week.',
  INVALID_TIME: 'Use 24-hour times like 09:00.',
  END_BEFORE_START: 'The class must end after it starts.',
  NO_SUBJECT: 'Enter the subject name.',
  EMPTY: 'The file is empty.',
  MISSING_COLUMNS: 'The first row must name the columns day, start, end and subject.',
  TOO_MANY: `Only the first ${MAX_SLOTS} classes were kept.`,
};

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const CHANGE_LABEL = { cancelled: 'Cancelled', changed: 'Changed', extra: 'Extra class' } as const;

function SlotLine({ slot, state, clash }: { slot: DatedSlot; state?: 'done' | 'now' | 'later'; clash?: boolean }) {
  return (
    <li className={`tt-slot tt-${slot.kind}${state ? ` is-${state}` : ''}`}>
      <span className="tt-slot-time">{format12(slot.start)}<span aria-hidden="true">–</span><span className="sr-only"> to </span>{format12(slot.end)}</span>
      <span className="tt-slot-main">
        <span className="tt-slot-subject" style={slot.change === 'cancelled' ? { textDecoration: 'line-through' } : undefined}>{slot.subject}{slot.code && <span className="tt-slot-code"> {slot.code}</span>}</span>
        <span className="tt-slot-meta">
          <span className="tt-kind">{KIND_LABEL[slot.kind]}</span>
          {slot.room && <span><MapPin size={12} aria-hidden="true" /> {slot.room}</span>}
          {slot.teacher && <span><UserRound size={12} aria-hidden="true" /> {slot.teacher}</span>}
          {clash && <span className="tt-clash"><TriangleAlert size={12} aria-hidden="true" /> Overlaps another class</span>}
        </span>
      </span>
      {slot.change && <span className={`badge ${slot.change === 'cancelled' ? 'badge-danger' : 'badge-warm'}`}>{CHANGE_LABEL[slot.change]}</span>}
      {state === 'now' && slot.change !== 'cancelled' && <span className="badge badge-accent">Now</span>}
    </li>
  );
}

function NoClassesYet() {
  return (
    <EmptyState icon={CalendarPlus} title="No classes added yet" description="Add your classes once, from the timetable JIIT gave your batch, or import a CSV. Signed in, they follow you to every device.">
      <Link href="/timetable?tab=edit" className="btn btn-primary"><Plus size={16} aria-hidden="true" /> Add classes</Link>
    </EmptyState>
  );
}

/** Today's classes, marked done / now / later. */
export function TodayView() {
  const [slots] = useTimetable();
  const [changes] = useClassChanges();
  const now = useNow();
  const clashIds = useMemo(() => new Set(detectClashes(slots).flat()), [slots]);
  if (!now) return <div className="skeleton" style={{ height: 180 }} aria-hidden="true" />;
  if (slots.length === 0) return <NoClassesYet />;

  const today = isoDay(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const ymd = localYmd(now);
  const list = classesOn(slots, changes, ymd);
  const tomorrow = classesOn(slots, changes, addDays(ymd, 1)).filter(slot => slot.change !== 'cancelled');

  return (
    <div className="stack">
      <NextClassCard />
      <section className="card stack stack-sm" aria-labelledby="tt-today-title">
        <h2 id="tt-today-title" className="h5">{DAYS[today - 1]}</h2>
        {list.length === 0 ? (
          <p className="text-muted">No classes today.{tomorrow.length > 0 ? ` Tomorrow starts at ${format12(tomorrow[0].start)} with ${tomorrow[0].subject}.` : ''}</p>
        ) : (
          <ol className="tt-list">
            {list.map(slot => {
              const start = minutesOf(slot.start) ?? 0;
              const end = minutesOf(slot.end) ?? 0;
              const state = minute >= end ? 'done' : minute >= start ? 'now' : 'later';
              return <SlotLine key={slot.id} slot={slot} state={state} clash={clashIds.has(slot.id)} />;
            })}
          </ol>
        )}
      </section>
      <ClassChanges />
    </div>
  );
}

/** Monday to Saturday (and Sunday when used) side by side. */
export function WeekView() {
  const [slots] = useTimetable();
  const now = useNow();
  const clashIds = useMemo(() => new Set(detectClashes(slots).flat()), [slots]);
  if (slots.length === 0) return <NoClassesYet />;
  const days = slots.some(slot => slot.day === 7) ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6];
  const today = now ? isoDay(now) : 0;
  return (
    <div className="tt-week" role="list" aria-label="Classes by day">
      {days.map(day => {
        const list = slotsForDay(slots, day);
        return (
          <section key={day} role="listitem" className={`card tt-day${day === today ? ' is-today' : ''}`} aria-label={DAYS[day - 1]}>
            <h3 className="tt-day-name">{DAYS[day - 1]}{day === today && <span className="badge badge-accent">Today</span>}</h3>
            {list.length === 0 ? <p className="tiny text-muted">No classes</p> : (
              <ol className="tt-list">{list.map(slot => <SlotLine key={slot.id} slot={slot} clash={clashIds.has(slot.id)} />)}</ol>
            )}
          </section>
        );
      })}
    </div>
  );
}

type Draft = { day: string; start: string; end: string; subject: string; kind: SlotKind; room: string; teacher: string; code: string };
const BLANK: Draft = { day: '1', start: '09:00', end: '09:50', subject: '', kind: 'lecture', room: '', teacher: '', code: '' };

/** Add, edit and remove classes; import and export CSV; download a calendar file. */
export function EditView() {
  const [slots, setSlots] = useTimetable();
  const confirm = useConfirm();
  const snapshot = useAttendanceSnapshot();
  const [draft, setDraft] = useState<Draft>(BLANK);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [importNote, setImportNote] = useState('');
  const [termStart, setTermStart] = useState('');
  const [weeks, setWeeks] = useState('16');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const ordered = useMemo(() => sortSlots(slots), [slots]);
  const clashIds = useMemo(() => new Set(detectClashes(slots).flat()), [slots]);
  const suggestions = useMemo(() => {
    const names = new Set<string>(slots.map(slot => slot.subject));
    for (const subject of snapshot?.subjects ?? []) if (subject.name) names.add(subject.name);
    return [...names].sort();
  }, [slots, snapshot]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(prev => ({ ...prev, [key]: value }));

  function onStartChange(value: string) {
    // Keep the class length the same when the start time moves.
    setDraft(prev => {
      const oldStart = minutesOf(prev.start);
      const oldEnd = minutesOf(prev.end);
      const start = minutesOf(value);
      if (oldStart === null || oldEnd === null || start === null) return { ...prev, start: value };
      const end = Math.min(23 * 60 + 59, start + Math.max(10, oldEnd - oldStart));
      return { ...prev, start: value, end: `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}` };
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const result = normaliseSlot({ ...draft, id: editing ?? undefined });
    if (!result.ok) { setError(PROBLEM[result.reason]); return; }
    if (!editing && slots.length >= MAX_SLOTS) { setError(`A timetable can hold up to ${MAX_SLOTS} classes.`); return; }
    const slot = editing ? result.slot : { ...result.slot, id: window.crypto.randomUUID().slice(0, 18) };
    setSlots(prev => (editing ? prev.map(item => (item.id === editing ? slot : item)) : [...prev, slot]));
    setEditing(null);
    setDraft(prev => ({ ...BLANK, day: prev.day, kind: prev.kind }));
  }

  function edit(slot: TimetableSlot) {
    setEditing(slot.id);
    setError('');
    setDraft({ day: String(slot.day), start: slot.start, end: slot.end, subject: slot.subject, kind: slot.kind, room: slot.room, teacher: slot.teacher, code: slot.code });
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function remove(slot: TimetableSlot) {
    const answer = await confirm({ title: `Remove ${slot.subject}?`, description: `${DAYS[slot.day - 1]}, ${format12(slot.start)}. It is removed from your timetable.`, confirmLabel: 'Remove', tone: 'danger' });
    if (answer.confirmed) setSlots(prev => prev.filter(item => item.id !== slot.id));
  }

  async function clearAll() {
    const answer = await confirm({ title: 'Clear the whole timetable?', description: `All ${slots.length} classes are removed. Export a CSV first if you want a copy.`, confirmLabel: 'Clear timetable', tone: 'danger' });
    if (answer.confirmed) setSlots([]);
  }

  async function importFile(file: File) {
    setImportNote('');
    if (file.size > 200_000) { setImportNote('That file is too large for a timetable (over 200 KB).'); return; }
    const { slots: read, errors } = parseTimetableCsv(await file.text());
    if (read.length === 0) {
      setImportNote(errors.length ? `Nothing imported. ${errors.slice(0, 3).map(e => `Line ${e.line}: ${PROBLEM[e.reason]}`).join(' ')}` : 'Nothing imported: the file has no classes.');
      return;
    }
    const replace = slots.length > 0 ? (await confirm({
      title: `Import ${read.length} classes`,
      description: 'Replace your current timetable, or keep it and add these classes to it?',
      confirmLabel: 'Replace current',
      cancelLabel: 'Add to current',
    })).confirmed : true;
    setSlots(prev => (replace ? read : [...prev, ...read.map(slot => ({ ...slot, id: window.crypto.randomUUID().slice(0, 18) }))].slice(0, MAX_SLOTS)));
    setImportNote(`Imported ${read.length} class${read.length === 1 ? '' : 'es'}.${errors.length ? ` Skipped ${errors.length} line${errors.length === 1 ? '' : 's'}: ${errors.slice(0, 3).map(e => `line ${e.line} (${PROBLEM[e.reason]})`).join(', ')}.` : ''}`);
  }

  function exportIcs() {
    const result = toIcs(slots, { startDate: termStart, weeks: Number(weeks) || 16 });
    if (!result.ok) { setImportNote('Choose the first day of term to create the calendar file.'); return; }
    download('jiit-timetable.ics', result.ics, 'text/calendar;charset=utf-8');
  }

  return (
    <div className="stack stack-lg">
      <form ref={formRef} className="card stack" onSubmit={submit} aria-labelledby="tt-form-title" noValidate>
        <h2 id="tt-form-title" className="h5">{editing ? 'Edit class' : 'Add a class'}</h2>
        <div className="tt-form">
          <label className="field"><span className="field-label">Day</span>
            <select className="select" value={draft.day} onChange={e => set('day', e.target.value)}>
              {DAYS.map((name, i) => <option key={name} value={String(i + 1)}>{name}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Starts</span><input className="input" type="time" value={draft.start} onChange={e => onStartChange(e.target.value)} required /></label>
          <label className="field"><span className="field-label">Ends</span><input className="input" type="time" value={draft.end} onChange={e => set('end', e.target.value)} required /></label>
          <label className="field"><span className="field-label">Type</span>
            <select className="select" value={draft.kind} onChange={e => set('kind', e.target.value as SlotKind)}>
              <option value="lecture">Lecture</option><option value="tutorial">Tutorial</option><option value="lab">Lab</option>
            </select>
          </label>
          <label className="field tt-form-wide"><span className="field-label">Subject</span>
            <input className="input" value={draft.subject} onChange={e => set('subject', e.target.value)} maxLength={80} list="tt-subjects" placeholder="e.g. Data Structures" required />
            <datalist id="tt-subjects">{suggestions.map(name => <option key={name} value={name} />)}</datalist>
          </label>
          <label className="field"><span className="field-label">Room <span className="opt">optional</span></span><input className="input" value={draft.room} onChange={e => set('room', e.target.value)} maxLength={40} placeholder="e.g. G6" /></label>
          <label className="field"><span className="field-label">Teacher <span className="opt">optional</span></span><input className="input" value={draft.teacher} onChange={e => set('teacher', e.target.value)} maxLength={60} /></label>
          <label className="field"><span className="field-label">Course code <span className="opt">optional</span></span><input className="input" value={draft.code} onChange={e => set('code', e.target.value)} maxLength={20} /></label>
        </div>
        {snapshot?.subjects?.length ? <p className="field-help">Subject names from your last My JIIT attendance are suggested as you type.</p> : null}
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="row">
          <Button type="submit" variant="primary">{editing ? <><Pencil size={15} aria-hidden="true" /> Save class</> : <><Plus size={15} aria-hidden="true" /> Add class</>}</Button>
          {editing && <Button variant="ghost" onClick={() => { setEditing(null); setDraft(BLANK); setError(''); }}>Cancel edit</Button>}
        </div>
      </form>

      <section className="card stack stack-sm" aria-labelledby="tt-all-title">
        <div className="tt-head">
          <h2 id="tt-all-title" className="h5">All classes <span className="text-muted">({slots.length})</span></h2>
          {slots.length > 0 && <Button size="sm" variant="ghost" onClick={clearAll}><Trash2 size={14} aria-hidden="true" /> Clear all</Button>}
        </div>
        {clashIds.size > 0 && <p className="notice notice-warning" role="status"><TriangleAlert size={15} aria-hidden="true" /> Some classes overlap. Check the ones marked below.</p>}
        {ordered.length === 0 ? <p className="text-muted">Nothing added yet. Use the form above or import a CSV.</p> : (
          <ul className="tt-edit-list">
            {ordered.map(slot => (
              <li key={slot.id} className="tt-edit-row">
                <span className="tt-edit-day">{DAYS[slot.day - 1].slice(0, 3)}</span>
                <ol className="tt-list"><SlotLine slot={slot} clash={clashIds.has(slot.id)} /></ol>
                <span className="tt-edit-actions">
                  <Button size="xs" variant="ghost" onClick={() => edit(slot)} aria-label={`Edit ${slot.subject} on ${DAYS[slot.day - 1]}`}><Pencil size={14} aria-hidden="true" /></Button>
                  <Button size="xs" variant="ghost" onClick={() => remove(slot)} aria-label={`Remove ${slot.subject} on ${DAYS[slot.day - 1]}`}><Trash2 size={14} aria-hidden="true" /></Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card stack stack-sm" aria-labelledby="tt-io-title">
        <h2 id="tt-io-title" className="h5">Share, import, export and calendar</h2>
        <p className="text-muted small">CSV columns: <span className="mono">day, start, end, subject, kind, room, teacher, code</span>. Days can be names (Mon) or numbers (1 = Monday); times are 24-hour.</p>
        <div className="row">
          <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={e => { const file = e.target.files?.[0]; if (file) void importFile(file); e.target.value = ''; }} />
          <Button onClick={() => fileRef.current?.click()}><Upload size={15} aria-hidden="true" /> Import CSV</Button>
          <Button onClick={() => download('jiit-timetable.csv', toCsv(slots), 'text/csv;charset=utf-8')} disabled={slots.length === 0}><Download size={15} aria-hidden="true" /> Export CSV</Button>
          <ShareTimetableButton />
          <Button variant="ghost" onClick={() => download('jiit-timetable-template.csv', 'day,start,end,subject,kind,room,teacher,code\n', 'text/csv;charset=utf-8')}><FileUp size={15} aria-hidden="true" /> Blank template</Button>
        </div>
        <div className="tt-ics">
          <label className="field"><span className="field-label">First day of term</span><input className="input" type="date" value={termStart} onChange={e => setTermStart(e.target.value)} /></label>
          <label className="field"><span className="field-label">Weeks</span><input className="input" type="number" min={1} max={30} value={weeks} onChange={e => setWeeks(e.target.value)} /></label>
          <Button variant="primary" onClick={exportIcs} disabled={slots.length === 0 || !termStart}><CalendarPlus size={15} aria-hidden="true" /> Download calendar (.ics)</Button>
        </div>
        <p className="field-help">The calendar file repeats every class weekly in India Standard Time. Import it into Google Calendar, Outlook or your phone.</p>
        {importNote && <p className="notice" role="status">{importNote}</p>}
      </section>
    </div>
  );
}
