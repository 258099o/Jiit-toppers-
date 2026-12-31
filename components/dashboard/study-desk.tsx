'use client';

import '@/components/vault/subject-card.css';
import Link from 'next/link';
import { ArrowRight, FileSearch, LibraryBig, Upload } from 'lucide-react';
import { SubjectCard } from '@/components/vault/subject-card';
import { useRecentSubjects, useShelf } from '@/components/vault/use-vault';
import type { SubjectCard as Subject } from '@/lib/vault/query.mjs';

/** A student's own subjects, one tap from their files: pinned ones first, then the ones they opened last. */
export function StudyDesk({ subjects, semester }: { subjects: Subject[]; semester: number }) {
  const { shelf } = useShelf();
  const { recentSubjects } = useRecentSubjects();
  const place = (slug: string) => {
    const pinned = shelf.indexOf(slug);
    if (pinned >= 0) return pinned;
    const recent = recentSubjects.indexOf(slug);
    return recent >= 0 ? 100 + recent : 1000;
  };
  const books = [...subjects].sort((a, b) => place(a.slug) - place(b.slug));
  return (
    <section className="card stack study-desk" aria-labelledby="study-desk-title">
      <div className="widget-head">
        <h2 id="study-desk-title"><LibraryBig size={18} aria-hidden="true" /> My subjects</h2>
        <Link href="/vault" className="link-arrow small">Open Study Vault <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
      {books.length ? (
        <ul className="subject-grid book-row">{books.map((subject, idx) => <SubjectCard key={subject.slug} subject={subject} paletteIndex={idx} />)}</ul>
      ) : (
        <p className="muted small">Nobody has added files for semester {semester} yet. If you have notes or papers, share the first one.</p>
      )}
      <div className="row study-desk-links" style={{ gap: 8 }}>
        <Link href="/papers" className="chip"><FileSearch size={15} aria-hidden="true" /> Past papers</Link>
        <Link href="/vault?tab=library" className="chip"><LibraryBig size={15} aria-hidden="true" /> All files</Link>
        <Link href="/vault?tab=submit" className="chip"><Upload size={15} aria-hidden="true" /> Share a file</Link>
      </div>
    </section>
  );
}
