'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import {
  DAYS,
  minutesOf,
  normaliseSlot,
  type SlotKind,
  type TimetableSlot,
} from '@/lib/timetable/timetable.mjs';

const PROBLEM: Record<string, string> = {
  INVALID: 'Could not save this class.',
  INVALID_DAY: 'Choose a valid day.',
  INVALID_TIME: 'Use 24-hour times like 09:00.',
  END_BEFORE_START: 'End time must be after start time.',
  NO_SUBJECT: 'Enter a subject name.',
};

type Draft = {
  day: string;
  start: string;
  end: string;
  subject: string;
  code: string;
  kind: SlotKind;
  room: string;
  teacher: string;
};

const toDraft = (slot: TimetableSlot | null): Draft =>
  slot
    ? {
        day: String(slot.day),
        start: slot.start,
        end: slot.end,
        subject: slot.subject,
        code: slot.code,
        kind: slot.kind,
        room: slot.room,
        teacher: slot.teacher,
      }
    : {
        day: '1',
        start: '09:00',
        end: '09:50',
        subject: '',
        code: '',
        kind: 'lecture',
        room: '',
        teacher: '',
      };

/**
 * Clean quick-edit modal opened when clicking any class card (or "+ Add class").
 * Includes a direct Delete button so mistakes are fixed in one tap.
 */
export function ClassEditorModal({
  slot,
  onClose,
  onSave,
  onDelete,
}: {
  slot: TimetableSlot | null;
  onClose: () => void;
  onSave: (saved: TimetableSlot, isNew: boolean) => void;
  onDelete?: (slot: TimetableSlot) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(slot));
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft(prev => ({ ...prev, [key]: value }));
    setError('');
  };

  const onStartChange = (value: string) => {
    setDraft(prev => {
      const oldStart = minutesOf(prev.start);
      const oldEnd = minutesOf(prev.end);
      const nextStart = minutesOf(value);
      if (oldStart === null || oldEnd === null || nextStart === null) {
        return { ...prev, start: value };
      }
      const nextEnd = Math.min(23 * 60 + 59, nextStart + Math.max(10, oldEnd - oldStart));
      return {
        ...prev,
        start: value,
        end: `${String(Math.floor(nextEnd / 60)).padStart(2, '0')}:${String(nextEnd % 60).padStart(2, '0')}`,
      };
    });
    setError('');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const result = normaliseSlot({ ...draft, id: slot?.id });
    if (!result.ok) {
      setError(PROBLEM[result.reason] ?? 'Check the fields and try again.');
      return;
    }
    onSave(result.slot, slot === null);
  };

  return (
    <div
      className="tt-modal-backdrop"
      role="presentation"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="tt-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tt-edit-modal-title"
      >
        <div className="tt-modal-head">
          <div>
            <h2 id="tt-edit-modal-title" className="tt-modal-title">
              {slot ? 'Edit class' : 'Add class'}
            </h2>
            <p className="tt-modal-sub">
              {slot ? 'Update details or delete it from your timetable.' : 'Add a lecture, lab, or tutorial.'}
            </p>
          </div>
          <button type="button" className="tt-modal-close" aria-label="Close" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form className="tt-modal-form" onSubmit={submit} noValidate>
          <label className="field tt-modal-span2">
            <span>Subject</span>
            <input
              className="input"
              required
              maxLength={80}
              placeholder="Mathematics-2"
              value={draft.subject}
              onChange={e => set('subject', e.target.value)}
            />
          </label>

          <label className="field">
            <span>Day</span>
            <select className="input" value={draft.day} onChange={e => set('day', e.target.value)}>
              {DAYS.map((name, i) => (
                <option key={name} value={i + 1}>{name}</option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Type</span>
            <select className="input" value={draft.kind} onChange={e => set('kind', e.target.value as SlotKind)}>
              <option value="lecture">Lecture</option>
              <option value="tutorial">Tutorial</option>
              <option value="lab">Lab</option>
            </select>
          </label>

          <label className="field">
            <span>Start</span>
            <input className="input" type="time" value={draft.start} onChange={e => onStartChange(e.target.value)} />
          </label>

          <label className="field">
            <span>End</span>
            <input className="input" type="time" value={draft.end} onChange={e => set('end', e.target.value)} />
          </label>

          <label className="field">
            <span>Room</span>
            <input className="input" maxLength={40} placeholder="G9" value={draft.room} onChange={e => set('room', e.target.value)} />
          </label>

          <label className="field">
            <span>Code</span>
            <input className="input" maxLength={24} placeholder="15B11MA211" value={draft.code} onChange={e => set('code', e.target.value)} />
          </label>

          <label className="field tt-modal-span2">
            <span>Teacher</span>
            <input className="input" maxLength={60} placeholder="Dr. Sandeep Chokker" value={draft.teacher} onChange={e => set('teacher', e.target.value)} />
          </label>

          {error && <p className="field-error tt-modal-span2" role="alert" style={{ margin: 0 }}>{error}</p>}

          <div className="tt-modal-foot tt-modal-span2" style={{ justifyContent: 'space-between' }}>
            {slot && onDelete ? (
              <button
                type="button"
                className="btn btn-sm tt-delete-btn"
                onClick={() => onDelete(slot)}
              >
                <Trash2 size={14} aria-hidden="true" /> Delete class
              </button>
            ) : <span />}
            <div className="row" style={{ gap: 8 }}>
              <Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
              <Button type="submit" variant="brand" size="sm">{slot ? 'Save changes' : 'Add class'}</Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
