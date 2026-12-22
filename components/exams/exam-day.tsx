'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BookOpen, ClipboardCheck, Plus, RotateCcw, X } from 'lucide-react';
import { useLocalStorageState } from '@/lib/use-local-storage';
import { papersHref, useUpcomingExams } from '@/components/dashboard/local-widgets';

const KEY = 'jiit-toppers:exam-checklist:v1';
const DEFAULT_ITEMS = [
  'College ID card',
  'Admit card, if issued',
  'Two pens, pencil, eraser, scale',
  'Calculator, if the exam allows one',
  'Room and seat checked on the portal',
  'Water bottle and a watch',
  'Leave early enough to be seated 15 minutes before',
];

type Checklist = { examId: string | null; items: Array<{ text: string; done: boolean }> };
const fresh = (examId: string | null, from?: Checklist): Checklist => ({ examId, items: (from?.items.map(i => i.text) ?? DEFAULT_ITEMS).map(text => ({ text, done: false })) });
const isChecklist = (v: unknown): v is Checklist => !!v && typeof v === 'object' && Array.isArray((v as Checklist).items);

/**
 * Shown when an exam in the student's planner is within two days: what to
 * carry, where the papers are, and how long is left. Ticks reset for each exam;
 * the list itself is the student's to edit.
 */
export function ExamDay({ compact = false }: { compact?: boolean }) {
  const exams = useUpcomingExams();
  const [list, setList] = useLocalStorageState<Checklist>(KEY, fresh(null), isChecklist);
  const [adding, setAdding] = useState('');
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);

  const next = exams[0];
  const start = next ? new Date(next.startsAt).getTime() : 0;
  const soon = next && now !== null && start - now < 48 * 3_600_000;

  // A new exam starts with every box unticked.
  useEffect(() => {
    if (soon && next && list.examId !== next.id) setList(prev => fresh(next.id, prev));
  }, [soon, next, list.examId, setList]);

  if (!soon || !next || now === null) return null;
  const hours = Math.max(0, Math.round((start - now) / 3_600_000));
  const done = list.items.filter(i => i.done).length;
  const toggle = (index: number) => setList(prev => ({ ...prev, items: prev.items.map((item, i) => (i === index ? { ...item, done: !item.done } : item)) }));

  return (
    <section className="card stack exam-day" aria-labelledby="exam-day-title">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <h2 id="exam-day-title" className="h4 row" style={{ margin: 0, gap: 8 }}><ClipboardCheck size={18} aria-hidden="true" /> {next.title} {hours <= 0 ? 'is now' : hours < 24 ? `in ${hours} h` : 'tomorrow'}</h2>
        <Link href={papersHref(next)} className="btn btn-soft btn-sm"><BookOpen size={14} aria-hidden="true" /> Papers and notes</Link>
      </div>
      {next.venue && <p className="small" style={{ margin: 0 }}>Venue: <strong>{next.venue}</strong></p>}
      <p className="small muted" style={{ margin: 0 }}>{done} of {list.items.length} ready</p>
      <ul className="exam-checklist">
        {list.items.slice(0, compact ? 4 : undefined).map((item, index) => (
          <li key={`${item.text}-${index}`}>
            <label><input type="checkbox" checked={item.done} onChange={() => toggle(index)} /> <span>{item.text}</span></label>
            {!compact && <button type="button" className="btn btn-ghost btn-sm" aria-label={`Remove ${item.text}`} onClick={() => setList(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }))}><X size={13} /></button>}
          </li>
        ))}
      </ul>
      {compact ? (list.items.length > 4 && <Link href="/exams?tab=mine" className="small">See the whole checklist</Link>) : (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <form className="row" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); const text = adding.trim().slice(0, 80); if (text) { setList(prev => ({ ...prev, items: [...prev.items, { text, done: false }].slice(0, 20) })); setAdding(''); } }}>
            <input className="input input-sm" value={adding} onChange={e => setAdding(e.target.value)} placeholder="Add an item" aria-label="Add a checklist item" maxLength={80} />
            <button type="submit" className="btn btn-secondary btn-sm"><Plus size={14} aria-hidden="true" /> Add</button>
          </form>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setList(fresh(next.id))}><RotateCcw size={14} aria-hidden="true" /> Reset to the default list</button>
        </div>
      )}
    </section>
  );
}
