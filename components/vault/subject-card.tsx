'use client';

import Link from 'next/link';
import { Pin, PinOff } from 'lucide-react';
import { VAULT_KINDS } from '@/lib/vault/classify.mjs';
import type { SubjectCard as Subject } from '@/lib/vault/query.mjs';
import { SubjectIcon } from './subject-icon';
import { useDoneFiles, useShelf } from './use-vault';

const SHORT: Partial<Record<string, [string, string]>> = {
  NOTE: ['note', 'notes'], SLIDES: ['slide deck', 'slide decks'], ASSIGNMENT: ['assignment', 'assignments'], TUTORIAL: ['tutorial', 'tutorials'],
  PYQ: ['past paper', 'past papers'], LAB: ['lab file', 'lab files'], BOOK: ['book', 'books'],
};

/** "18 notes, 7 past papers": the two largest types, then the rest as a total. */
export function kindSummary(subject: Subject) {
  const known = VAULT_KINDS.filter(kind => SHORT[kind] && subject.kinds[kind]).sort((a, b) => (subject.kinds[b] ?? 0) - (subject.kinds[a] ?? 0)).slice(0, 2);
  const parts = known.map(kind => `${subject.kinds[kind]} ${SHORT[kind]![subject.kinds[kind] === 1 ? 0 : 1]}`);
  const rest = subject.total - known.reduce((sum, kind) => sum + (subject.kinds[kind] ?? 0), 0);
  return [...parts, rest > 0 ? `${rest} ${parts.length ? 'more' : rest === 1 ? 'file' : 'files'}` : null].filter(Boolean).join(', ');
}

export function SubjectCard({ subject, showSemester = false }: { subject: Subject; showSemester?: boolean }) {
  const { isPinned, toggle } = useShelf();
  const { doneIn } = useDoneFiles();
  const pinned = isPinned(subject.slug);
  const done = Math.min(subject.total, doneIn(subject.slug).length);
  const facts = [subject.code, showSemester && subject.semesters.length ? `Semester ${subject.semesters.join(', ')}` : null].filter(Boolean).join(', ');
  return (
    <li className="card card-tight card-hover subject-card">
      <span className="icon-tile"><SubjectIcon name={subject.name} /></span>
      <div className="subject-card-body">
        <Link className="subject-card-link" href={`/vault/subject/${subject.slug}`}>{subject.name}</Link>
        {facts && <span className="small muted">{facts}</span>}
        <span className="small">{kindSummary(subject)}</span>
        {done > 0 && (
          <span className="subject-card-done small">
            <span className="progress" aria-hidden="true"><span className="progress-fill" style={{ display: 'block', width: `${(done / subject.total) * 100}%` }} /></span>
            {done} of {subject.total} done
          </span>
        )}
      </div>
      <button type="button" className="icon-btn subject-card-pin" aria-pressed={pinned} aria-label={`${pinned ? 'Take off' : 'Keep on'} my shelf: ${subject.name}`} title={pinned ? 'Take off my shelf' : 'Keep on my shelf'} onClick={() => toggle(subject.slug)}>
        {pinned ? <PinOff size={17} aria-hidden="true" /> : <Pin size={17} aria-hidden="true" />}
      </button>
    </li>
  );
}
