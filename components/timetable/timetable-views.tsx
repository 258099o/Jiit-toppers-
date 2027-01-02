'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CalendarPlus, Clock, Download, FileUp, GripVertical, MapPin, Pencil, Plus, Search, SlidersHorizontal, Trash2, TriangleAlert, Upload, UserRound } from 'lucide-react';
import { EmptyState } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { useConfirm } from '@/components/ui/confirm';
import { useToast } from '@/components/ui/toast';
import { useEarlyTyping } from '@/components/ui/use-early-typing';
import { useAttendanceSnapshot } from '@/lib/client/portal-store';
import type { MasterSearchHit } from '@/lib/timetable/master-query.mjs';
import {
  DAYS, MAX_SLOTS, detectClashes, isoDay, minutesOf, normaliseSlot, parseTimetableCsv, slotsForDay, sortSlots, toCsv, toIcs,
  type SlotKind, type TimetableSlot,
} from '@/lib/timetable/timetable.mjs';
import { addDays, classesOn, type DatedSlot } from '@/lib/calendar/class-changes.mjs';
import { ClassChanges } from './class-changes';
import { ClassEditorModal } from './class-editor-modal';
import { NextClassCard } from './next-class-card';
import { OfficialBatchModalButton } from './official-batch-preset';
import { ShareTimetableButton } from './share-timetable';
import { KIND_LABEL, format12, localYmd, useClassChanges, useNow, useTimetable } from './use-timetable';

const newId = () =>
  typeof window !== 'undefined' && typeof window.crypto?.randomUUID === 'function'
    ? window.crypto.randomUUID().slice(0, 18)
    : `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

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

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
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

function slotDurationHours(start: string, end: string) {
  const s = minutesOf(start);
  const e = minutesOf(end);
  if (s === null || e === null || e <= s) return 1;
  return Math.max(1, Math.ceil(e / 60) - Math.floor(s / 60));
}

function exactDuration(start: string, end: string) {
  const minutes = (minutesOf(end) ?? 0) - (minutesOf(start) ?? 0);
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

function NoClassesYet() {
  return (
    <EmptyState icon={CalendarPlus} title="No classes added yet" description="Pick your official Even 2027 programme and batch, add classes manually, or import a CSV.">
      <Link href="/timetable?tab=edit" className="btn btn-primary"><Plus size={16} aria-hidden="true" /> Add classes</Link>
    </EmptyState>
  );
}

/** Clean Today timeline: next class, 7-day strip, search across all batches, click any class to edit/delete. */
export function TodayView() {
  const toast = useToast();
  const [slots, setSlots] = useTimetable();
  const [changes] = useClassChanges();
  const now = useNow();
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<TimetableSlot | null | 'new'>(null);
  const clashIds = useMemo(() => new Set(detectClashes(slots).flat()), [slots]);
  const [search, setSearch] = useState<{query:string; hits:MasterSearchHit[]; error?:boolean} | null>(null);
  const searchHits = search?.query === query ? search.hits : [];
  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/timetables/even-2027/search.json?q=${encodeURIComponent(query.trim().slice(0,120))}`, {signal:controller.signal})
        .then(res => { if (!res.ok) throw new Error('Search unavailable'); return res.json(); })
        .then(hits => { if (!controller.signal.aborted) setSearch({query, hits}); })
        .catch(() => { if (!controller.signal.aborted) setSearch({query,hits:[],error:true}); });
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  if (!now) return <div className="skeleton" style={{ height: 220 }} aria-hidden="true" />;

  const todayIso = isoDay(now);
  const activeDay = pickedDay ?? todayIso;
  const mondayOffset = todayIso === 7 ? -6 : 1 - todayIso;
  const mondayYmd = addDays(localYmd(now), mondayOffset);
  const activeYmd = addDays(mondayYmd, activeDay - 1);
  const minute = now.getHours() * 60 + now.getMinutes();
  const list = classesOn(slots, changes, activeYmd);
  const activeDate = new Date(`${activeYmd}T12:00:00`);
  const dateLabel = activeDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  const saveSlot = (saved: TimetableSlot, isNew: boolean) => {
    setSlots(prev => sortSlots(isNew ? [...prev, saved] : prev.map(s => (s.id === saved.id ? saved : s))));
    setEditing(null);
    toast.success(isNew ? 'Class added' : 'Class updated', saved.subject);
  };

  const deleteSlot = (target: TimetableSlot) => {
    setSlots(prev => prev.filter(s => s.id !== target.id));
    setEditing(null);
    toast.success('Class deleted', target.subject);
  };

  return (
    <section className="tt-board tt-shell" aria-label="Today's timetable">
      <div className="tt-hero-head">
        <div>
          <div className="tt-hero-date-row">
            <span className="tt-hero-date">{dateLabel}</span>
            <OfficialBatchModalButton />
          </div>
          <h2 className="tt-hero-title">{DAYS[activeDay - 1]}</h2>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {activeDay !== todayIso && (
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setPickedDay(null)}>
              Today
            </button>
          )}
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditing('new')}>
            <Plus size={14} aria-hidden="true" /> Add class
          </button>
        </div>
      </div>

      <label className="tt-search-wrap">
        <Search size={16} aria-hidden="true" />
        <input
          className="tt-search-input"
          type="search"
          placeholder="Search subject, code, room or faculty…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <span className="tt-search-tag">All batches</span>
      </label>

      {query.trim().length >= 2 && (
        <section className="stack stack-sm" aria-label="Cross-batch search results">
          {search?.query !== query ? <p role="status">Searching master timetables…</p> : search.error ? <p role="alert">Search unavailable. Try again.</p> : searchHits.length === 0 ? (
            <p className="card small text-muted" style={{ margin: 0 }}>No classes match “{query.trim()}”.</p>
          ) : (
            <ul className="tt-search-results">
              {searchHits.map(hit => (
                <li key={hit.id} className="tt-search-hit">
                  <div className="tt-search-hit-top">
                    <strong>{hit.subject} {hit.code && <span className="small text-muted">({hit.code})</span>}</strong>
                    <span className="badge">{SHORT_DAYS[hit.day - 1]} · {format12(hit.start)}–{format12(hit.end)}</span>
                  </div>
                  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                    {hit.room && <span className="badge badge-accent"><MapPin size={11} aria-hidden="true" /> {hit.room}</span>}
                    {hit.optional && <span className="badge badge-warm">Optional / confirm registration</span>}
                    {hit.teacher && <span className="small text-muted">{hit.teacher}</span>}
                    <span className="small text-muted">{hit.batches.slice(0, 8).join(', ')}{hit.batches.length > 8 ? ` +${hit.batches.length - 8}` : ''}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="tt-week-strip" role="group" aria-label="Select day of week">
        {SHORT_DAYS.map((label, i) => {
          const d = i + 1;
          const ymd = addDays(mondayYmd, i);
          const dayNum = Number(ymd.slice(8, 10));
          const hasClasses = slotsForDay(slots, d).length > 0;
          const isActive = d === activeDay;
          const isToday = d === todayIso;
          return (
            <button
              key={label}
              type="button"
              className={`tt-day-btn${isActive ? ' is-active' : ''}${isToday ? ' is-today' : ''}${hasClasses ? ' has-classes' : ''}`}
              aria-pressed={isActive}
              onClick={() => setPickedDay(d)}
            >
              <span className="tt-day-btn-name">{label}</span>
              <span className="tt-day-btn-num">{dayNum}</span>
              <span className="tt-day-dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {slots.length === 0 ? (
        <NoClassesYet />
      ) : (
        <>
          {activeDay === todayIso && list.length > 0 && <NextClassCard />}
          {list.length === 0 ? (
            <div className="card text-muted">No classes on {DAYS[activeDay - 1]}.</div>
          ) : (
            <ol className="tt-timeline">
              {list.map(slot => {
                const start = minutesOf(slot.start) ?? 0;
                const end = minutesOf(slot.end) ?? 0;
                const state = activeDay === todayIso ? (minute >= end ? 'done' : minute >= start ? 'now' : 'later') : 'later';
                const cancelled = slot.change === 'cancelled';
                const duration = exactDuration(slot.start, slot.end);
                const teachers = slot.teacher ? slot.teacher.split(',').map(t => t.trim()).filter(Boolean) : [];
                const editableSlot = slots.find(s => s.id === slot.id) ?? null;
                return (
                  <li key={slot.id} className={`tt-rail-item${state === 'now' && !cancelled ? ' is-now' : ''}`}>
                    <div className="tt-rail-time">
                      <strong>{format12(slot.start)}</strong>
                      <span>{format12(slot.end)}</span>
                    </div>
                    <div className="tt-rail-axis" aria-hidden="true">
                      <span className="tt-rail-dot" />
                    </div>
                    <button
                      type="button"
                      className={`tt-pulse-card is-clickable is-${slot.kind}${state === 'done' ? ' is-done' : ''}${cancelled ? ' is-cancelled' : ''}`}
                      onClick={() => { if (editableSlot) setEditing(editableSlot); }}
                      aria-label={`Edit or delete ${slot.subject}`}
                    >
                      <div className="tt-pulse-top">
                        <h3 className="tt-pulse-title" style={cancelled ? { textDecoration: 'line-through' } : undefined}>
                          {slot.subject}
                        </h3>
                        <div className="row" style={{ gap: 6 }}>
                          {slot.change && <span className={`badge ${cancelled ? 'badge-danger' : 'badge-warm'}`}>{CHANGE_LABEL[slot.change]}</span>}
                          {state === 'now' && !cancelled && <span className="badge badge-danger">Live</span>}
                          {editableSlot && <Pencil size={13} className="tt-card-edit-hint" aria-hidden="true" />}
                        </div>
                      </div>
                      <div className="tt-pulse-sub">
                        <span>{duration} · {KIND_LABEL[slot.kind]}</span>
                        {slot.code && <span className="tt-meta-pill">{slot.code}</span>}
                        {slot.room && <span className="tt-meta-pill"><MapPin size={11} aria-hidden="true" /> {slot.room}</span>}
                        {clashIds.has(slot.id) && <span className="tt-clash"><TriangleAlert size={12} aria-hidden="true" /> Overlap</span>}
                      </div>
                      {teachers.length > 0 && (
                        <div className="tt-faculty-chips">
                          {teachers.map(name => (
                            <span key={name} className="tt-faculty-chip"><UserRound size={11} aria-hidden="true" /> {name}</span>
                          ))}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <ClassChanges />
        </>
      )}

      {editing !== null && (
        <ClassEditorModal
          slot={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={saveSlot}
          onDelete={deleteSlot}
        />
      )}
    </section>
  );
}

/** Interactive weekly matrix grid with Customize mode (drag & drop rescheduling + click to edit/delete). */
export function WeekView() {
  const toast = useToast();
  const [slots, setSlots] = useTimetable();
  const now = useNow();
  const [customize, setCustomize] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropKey, setDropKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<TimetableSlot | null | 'new'>(null);

  if (slots.length === 0) {
    return (
      <section className="tt-board tt-shell">
        <div className="tt-hero-head">
          <OfficialBatchModalButton />
          <Button variant="brand" size="sm" onClick={() => setEditing('new')}>
            <Plus size={14} aria-hidden="true" /> Add class
          </Button>
        </div>
        <NoClassesYet />
        {editing !== null && (
          <ClassEditorModal
            slot={null}
            onClose={() => setEditing(null)}
            onSave={(saved) => {
              setSlots([saved]);
              setEditing(null);
              toast.success('Class added', saved.subject);
            }}
          />
        )}
      </section>
    );
  }

  const days = slots.some(slot => slot.day === 7) ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6];
  const today = now ? isoDay(now) : 0;

  const hours = slots.map(s => Math.floor((minutesOf(s.start) ?? 540) / 60));
  const endHours = slots.map(s => Math.ceil((minutesOf(s.end) ?? 1020) / 60));
  const minHour = Math.min(9, ...hours);
  const maxHour = Math.max(16, ...endHours.map(h => h - 1));
  const rows: number[] = [];
  for (let h = minHour; h <= maxHour; h += 1) rows.push(h);

  const hourLabel = (h: number) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? 'AM' : 'PM'}`;
  const covered = new Set<string>();
  const byStart = new Map<string, TimetableSlot[]>();
  for (const slot of sortSlots(slots)) {
    const startH = Math.floor((minutesOf(slot.start) ?? 540) / 60);
    const span = slotDurationHours(slot.start, slot.end);
    const key = `${slot.day}|${startH}`;
    byStart.set(key, [...(byStart.get(key) ?? []), slot]);
    for (let i = 1; i < span; i += 1) {
      covered.add(`${slot.day}|${startH + i}`);
    }
  }

  const moveSlot = (id: string, targetDay: number, targetHour: number) => {
    const moving = slots.find(s => s.id === id);
    if (!moving) return;
    const oldStart = minutesOf(moving.start) ?? 540;
    const oldEnd = minutesOf(moving.end) ?? oldStart + 50;
    const duration = Math.max(15, oldEnd - oldStart);
    const nextStart = targetHour * 60;
    const nextEnd = Math.min(23 * 60 + 59, nextStart + duration);
    const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    if (moving.day === targetDay && moving.start === fmt(nextStart)) return;
    const updated: TimetableSlot = { ...moving, day: targetDay, start: fmt(nextStart), end: fmt(nextEnd) };
    setSlots(prev => sortSlots(prev.map(s => (s.id === id ? updated : s))));
    toast.success('Class moved', `${moving.subject} → ${SHORT_DAYS[targetDay - 1]} ${format12(updated.start)}`);
  };

  const saveSlot = (saved: TimetableSlot, isNew: boolean) => {
    setSlots(prev => sortSlots(isNew ? [...prev, saved] : prev.map(s => (s.id === saved.id ? saved : s))));
    setEditing(null);
    toast.success(isNew ? 'Class added' : 'Class updated', saved.subject);
  };

  const deleteSlot = (target: TimetableSlot) => {
    setSlots(prev => prev.filter(s => s.id !== target.id));
    setEditing(null);
    toast.success('Class deleted', target.subject);
  };

  return (
    <section className="tt-board tt-shell" aria-label="Weekly timetable grid">
      <div className="tt-hero-head">
        <div className="tt-hero-date-row">
          <h2 className="h5" style={{ margin: 0 }}>Week</h2>
          <OfficialBatchModalButton />
          <span className="tt-tentative-badge">Even 2027 · Tentative</span>
        </div>
        <button
          type="button"
          className={customize ? 'btn btn-brand btn-sm' : 'btn btn-soft btn-sm'}
          aria-pressed={customize}
          onClick={() => setCustomize(v => !v)}
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          {customize ? 'Done' : 'Customize'}
        </button>
      </div>

      {customize && (
        <div className="tt-customize-bar" role="region" aria-label="Drag and drop customize mode">
          <span className="small strong">Drag cards to move · click any card to edit or delete</span>
          <button type="button" className="btn btn-brand btn-sm" onClick={() => setEditing('new')}>
            <Plus size={14} aria-hidden="true" /> Add class
          </button>
        </div>
      )}

      <div className="tt-matrix-scroll">
        <div
          className="tt-matrix"
          style={{ gridTemplateColumns: `72px repeat(${days.length}, minmax(132px, 1fr))` }}
          role="grid"
          aria-label="Weekly class timetable grid"
        >
          <div className="tt-matrix-head" role="columnheader">Time</div>
          {days.map(day => (
            <div key={day} className={`tt-matrix-head${day === today ? ' is-today' : ''}`} role="columnheader">
              {SHORT_DAYS[day - 1]}{day === today ? ' · Today' : ''}
            </div>
          ))}

          {rows.map((h, rowIdx) => (
            <div key={`row-${h}`} style={{ display: 'contents' }} role="row">
              <div className="tt-matrix-time" style={{ gridColumn: 1, gridRow: rowIdx + 2 }}>
                {hourLabel(h)}
              </div>
              {days.map((day, dayIdx) => {
                const key = `${day}|${h}`;
                const starting = byStart.get(key) ?? [];
                if (covered.has(key) && starting.length === 0) return null;
                const maxSpan = starting.length
                  ? Math.max(...starting.map(s => Math.min(rows.length - rowIdx, slotDurationHours(s.start, s.end))))
                  : 1;
                const isDropTarget = customize && dropKey === key;
                return (
                  <div
                    key={key}
                    className={`tt-matrix-cell${day === today ? ' is-today-col' : ''}${isDropTarget ? ' is-drop-target' : ''}`}
                    style={{
                      gridColumn: dayIdx + 2,
                      gridRow: `${rowIdx + 2} / span ${maxSpan}`,
                    }}
                    role="gridcell"
                    onDragOver={customize ? (e) => { e.preventDefault(); setDropKey(key); } : undefined}
                    onDragLeave={customize ? () => { if (dropKey === key) setDropKey(null); } : undefined}
                    onDrop={customize ? (e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData('text/plain') || dragId;
                      setDropKey(null);
                      setDragId(null);
                      if (id) moveSlot(id, day, h);
                    } : undefined}
                  >
                    {starting.map(slot => {
                      const duration = exactDuration(slot.start, slot.end);
                      return (
                        <article
                          key={slot.id}
                          className={`tt-matrix-block is-${slot.kind}${customize ? ' is-draggable' : ''}${dragId === slot.id ? ' is-dragging' : ''}`}
                          draggable={customize}
                          onDragStart={customize ? (e) => {
                            e.dataTransfer.setData('text/plain', slot.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDragId(slot.id);
                          } : undefined}
                          onDragEnd={customize ? () => { setDragId(null); setDropKey(null); } : undefined}
                          onClick={() => setEditing(slot)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setEditing(slot); } }}
                          aria-label={`${slot.subject} ${format12(slot.start)}, click to edit or delete`}
                        >
                          <div className="tt-matrix-block-top">
                            <span className="tt-matrix-code">
                              {customize && <GripVertical size={11} aria-hidden="true" style={{ marginRight: 2, verticalAlign: '-1px' }} />}
                              {slot.code || KIND_LABEL[slot.kind]}
                              {slotDurationHours(slot.start, slot.end) > 1 ? ` · ${duration}` : ''}
                            </span>
                            {slot.room && <span className="tt-matrix-room">{slot.room}</span>}
                          </div>
                          <div className="tt-matrix-subj">{slot.subject}</div>
                          <div className="tt-matrix-foot">
                            <span>{format12(slot.start)}–{format12(slot.end)}</span>
                            {slot.teacher && <span className="truncate">{slot.teacher.split(',')[0]}</span>}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {editing !== null && (
        <ClassEditorModal
          slot={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={saveSlot}
          onDelete={deleteSlot}
        />
      )}
    </section>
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
  const termStartField = useEarlyTyping(termStart, setTermStart);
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
    const slot = editing ? result.slot : { ...result.slot, id: newId() };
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
    setSlots(prev => (replace ? read : [...prev, ...read.map(slot => ({ ...slot, id: newId() }))].slice(0, MAX_SLOTS)));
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
          <label className="field"><span className="field-label">First day of term</span><input ref={termStartField} className="input" type="date" value={termStart} onChange={e => setTermStart(e.target.value)} /></label>
          <label className="field"><span className="field-label">Weeks</span><input className="input" type="number" min={1} max={30} value={weeks} onChange={e => setWeeks(e.target.value)} /></label>
          <Button variant="primary" onClick={exportIcs} disabled={slots.length === 0 || !termStart}><CalendarPlus size={15} aria-hidden="true" /> Download calendar (.ics)</Button>
        </div>
        <p className="field-help">The calendar file repeats every class weekly in India Standard Time. Import it into Google Calendar, Outlook or your phone.</p>
        {importNote && <p className="notice" role="status">{importNote}</p>}
      </section>
    </div>
  );
}
