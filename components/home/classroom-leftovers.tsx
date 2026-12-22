'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { leftoverSummary, type LeftoverWork } from '@/lib/classroom/leftover.mjs';

/** One line on the home page: Classroom work still to turn in. Hidden unless Classroom is connected. */
export function ClassroomLeftovers() {
  const [work, setWork] = useState<LeftoverWork[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/classroom', { signal: controller.signal, cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then((data: { status?: string; work?: LeftoverWork[] } | null) => { if (data?.status === 'ok' && Array.isArray(data.work)) setWork(data.work); })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  if (!work) return null;
  const summary = leftoverSummary(work);
  const next = work.find(item => item.state !== 'done');
  return (
    <Link href="/dashboard#classroom" className="card home-classroom" aria-label={`Google Classroom: ${summary.left} left to do, ${summary.overdue} overdue`}>
      <GraduationCap size={18} aria-hidden="true" />
      <span>
        <strong>{summary.left ? `${summary.left} Classroom ${summary.left === 1 ? 'task' : 'tasks'} left` : 'Classroom: all caught up'}</strong>
        {summary.overdue > 0 && <span className="badge badge-warm">{summary.overdue} overdue</span>}
        {next && <span className="small muted"> Next: {next.title} ({next.course})</span>}
      </span>
    </Link>
  );
}
