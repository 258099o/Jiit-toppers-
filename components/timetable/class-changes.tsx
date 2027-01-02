'use client';

import { useState, type FormEvent } from 'react';
import { CalendarX2, Plus, Trash2 } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/interactive';
import { formatDate } from '@/components/ui/display';
import { useToast } from '@/components/ui/toast';
import { currentChanges, normaliseChange, saveChange, weekdayOf, type ChangeField, type ChangeKind, type ClassChange } from '@/lib/calendar/class-changes.mjs';
import { DAYS, slotsForDay, type TimetableSlot } from '@/lib/timetable/timetable.mjs';
import { format12, localYmd, useClassChanges, useNow, useTimetable } from './use-timetable';

const day = (ymd: string) => formatDate(`${ymd}T12:00:00+05:30`, { weekday: 'short', day: 'numeric', month: 'short' });
const newChangeId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `chg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function lineFor(change: ClassChange, slots: TimetableSlot[]) {
  const slot = slots.find(entry => entry.id === change.slotId);
  if (change.kind === 'extra') return { title: `Extra class: ${change.subject}`, meta: `${format12(change.start!)} to ${format12(change.end!)}${change.room ? `, ${change.room}` : ''}` };
  if (!slot) return null;
  return change.kind === 'cancelled'
    ? { title: `${slot.subject} is cancelled`, meta: format12(slot.start) }
    : { title: `${slot.subject} has changed`, meta: `${format12(change.start!)} to ${format12(change.end!)}${change.room ? `, ${change.room}` : ''}` };
}

/** Coming one-off changes, and a form to add one. The weekly timetable stays as it is. */
export function ClassChanges() {
  const [slots] = useTimetable();
  const [changes, setChanges] = useClassChanges();
  const now = useNow();
  const [adding, setAdding] = useState(false);
  if (!now || !slots.length) return null;
  const today = localYmd(now);
  const coming = currentChanges(changes, today).flatMap(change => { const line = lineFor(change, slots); return line ? [{ change, line }] : []; });

  return (
    <section className="card stack stack-sm" aria-labelledby="class-changes">
      <div className="widget-head">
        <h2 id="class-changes"><span aria-hidden="true" style={{ display: 'inline-flex' }}><CalendarX2 size={18} /></span>Class changes</h2>
        <Button size="sm" onClick={() => setAdding(true)}><Plus size={15} aria-hidden="true" /> Add a change</Button>
      </div>
      {coming.length ? (
        <ul className="list">
          {coming.map(({ change, line }) => (
            <li key={change.id} className="list-item">
              <div className="list-item-body"><div className="list-item-title">{line.title}</div><div className="list-item-meta">{day(change.date)}, {line.meta}</div></div>
              <button type="button" className="icon-btn" aria-label={`Undo: ${line.title} on ${day(change.date)}`} title="Undo this change" onClick={() => setChanges(prev => prev.filter(entry => entry.id !== change.id))}><Trash2 size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      ) : <p className="small muted">Class cancelled, moved to another room, or an extra one? Add it here. It applies to that date only, and only you see it.</p>}
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add a class change" description="It applies to one date. Your weekly timetable stays the same.">
        <ChangeForm slots={slots} today={today} onSave={change => { setChanges(prev => saveChange(prev, change, today)); setAdding(false); }} />
      </Dialog>
    </section>
  );
}

function ChangeForm({ slots, today, onSave }: { slots: TimetableSlot[]; today: string; onSave: (change: ClassChange) => void }) {
  const toast = useToast();
  const [kind, setKind] = useState<ChangeKind>('cancelled');
  const [date, setDate] = useState(today);
  const list = date ? slotsForDay(slots, weekdayOf(date)) : [];
  const [picked, setPicked] = useState('');
  const slot = list.find(entry => entry.id === picked) ?? list[0];
  const [typed, setTyped] = useState<{ start?: string; end?: string; room?: string; subject?: string; teacher?: string }>({});
  const [error, setError] = useState<{ field: ChangeField; reason: string } | null>(null);
  const usual = kind === 'changed' ? slot : undefined;
  const value = { start: typed.start ?? usual?.start ?? '', end: typed.end ?? usual?.end ?? '', room: typed.room ?? usual?.room ?? '', subject: typed.subject ?? '', teacher: typed.teacher ?? '' };
  const set = (name: keyof typeof typed, next: string) => { setError(null); setTyped(prev => ({ ...prev, [name]: next })); };
  const bad = (field: ChangeField) => ({ 'aria-invalid': error?.field === field || undefined, 'aria-describedby': error?.field === field ? 'change-error' : undefined });
  const problem = (field: ChangeField) => error?.field === field && <span className="field-error" id="change-error" role="alert">{error.reason}</span>;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (date && date < today) { setError({ field: 'date', reason: 'Choose today or a later date.' }); return; }
    const result = normaliseChange({ ...value, id: newChangeId(), kind, date, slotId: slot?.id }, slots);
    if (!result.ok) { setError(result); return; }
    onSave(result.change);
    toast.success('Change saved', 'Your next class and today’s list already use it.');
  };

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="form-grid two">
        <label className="field"><span className="field-label">What changed</span>
          <select className="select" value={kind} onChange={event => { setKind(event.target.value as ChangeKind); setTyped({}); setError(null); }}>
            <option value="cancelled">Class cancelled</option><option value="changed">Different room or time</option><option value="extra">Extra class</option>
          </select>
        </label>
        <label className="field"><span className="field-label">Date</span>
          <input className="input" type="date" min={today} value={date} {...bad('date')} onChange={event => { setDate(event.target.value); setPicked(''); setTyped({}); setError(null); }} />
          {problem('date')}
        </label>
      </div>
      {kind !== 'extra' && (
        <label className="field"><span className="field-label">Class</span>
          <select className="select" value={slot?.id ?? ''} disabled={!list.length} {...bad('slotId')} onChange={event => { setPicked(event.target.value); setTyped({}); setError(null); }}>
            {list.length ? list.map(entry => <option key={entry.id} value={entry.id}>{format12(entry.start)} {entry.subject}</option>) : <option value="">No classes on {date ? DAYS[weekdayOf(date) - 1] : 'that day'}</option>}
          </select>
          {problem('slotId')}
        </label>
      )}
      {kind === 'extra' && (
        <div className="form-grid two">
          <label className="field"><span className="field-label">Subject</span><input className="input" maxLength={80} value={value.subject} {...bad('subject')} onChange={event => set('subject', event.target.value)} />{problem('subject')}</label>
          <label className="field"><span className="field-label">Teacher <span className="opt">optional</span></span><input className="input" maxLength={60} value={value.teacher} onChange={event => set('teacher', event.target.value)} /></label>
        </div>
      )}
      {kind !== 'cancelled' && (
        <div className="form-grid two">
          <label className="field"><span className="field-label">Starts</span><input className="input" type="time" value={value.start} {...bad('start')} onChange={event => set('start', event.target.value)} />{problem('start')}</label>
          <label className="field"><span className="field-label">Ends</span><input className="input" type="time" value={value.end} {...bad('end')} onChange={event => set('end', event.target.value)} />{problem('end')}</label>
          <label className="field"><span className="field-label">Room <span className="opt">optional</span></span><input className="input" maxLength={40} value={value.room} {...bad('room')} onChange={event => set('room', event.target.value)} />{problem('room')}</label>
        </div>
      )}
      <Button type="submit" variant="brand" style={{ justifySelf: 'start' }}>Save change</Button>
    </form>
  );
}
