'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, EyeOff, Flag, MapPin, MessageSquareQuote, X } from 'lucide-react';
import { useSingleAction } from '@/components/use-single-action';
import { useConfirm } from '@/components/ui/confirm';
import { EmptyState, timeAgo } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';

export type ReportRow = {
  id: string; reason: string; createdAt: string; reporterName: string | null;
  target: { type: 'DISCUSSION' | 'REPLY'; id: string; threadId: string; excerpt: string; isHidden: boolean };
};
export type ExperienceRow = { id: string; title: string; content: string; company: string; role: string | null; year: number | null; createdAt: string; authorName: string | null };

export type CabinRow = { id: string; campus: string; teacherName: string; cabin: string; current: string | null; createdAt: string; submitterName: string | null; showCredit: boolean };

export function ReportQueue({ reports }: { reports: ReportRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const { busy, run } = useSingleAction();
  const confirm = useConfirm();

  const resolve = async (report: ReportRow) => {
    const result = await request(`/api/community/reports/${report.id}`, { method: 'PATCH', body: { resolved: true } });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success('Report dismissed');
    router.refresh();
  };

  const hide = async (report: ReportRow) => {
    const answer = await confirm({ title: 'Hide this content?', description: 'Hides it from students, resolves its open reports and notifies the author.', confirmLabel: 'Hide', tone: 'danger', requireReason: { label: 'Reason shown to the author', optional: true, maxLength: 300 } });
    if (!answer.confirmed) return;
    const result = await request('/api/community/moderate', { method: 'POST', body: { targetType: report.target.type, targetId: report.target.id, action: 'HIDE', reason: answer.reason || report.reason.slice(0, 300) } });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success('Content hidden');
    router.refresh();
  };

  if (reports.length === 0) return <EmptyState icon={Flag} title="No open reports" description="Reported threads and replies appear here." />;
  return (
    <ul className="stack stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {reports.map(report => (
        <li key={report.id} className="card stack stack-sm">
          <div className="row" style={{ gap: 8 }}>
            <span className="badge badge-warning">{report.target.type === 'DISCUSSION' ? 'Thread' : 'Reply'}</span>
            {report.target.isHidden && <span className="badge badge-danger">Already hidden</span>}
            <span className="tiny muted">reported {timeAgo(report.createdAt)} by {report.reporterName ?? 'a student'}</span>
          </div>
          <p className="small"><strong>Reason:</strong> {report.reason}</p>
          <blockquote className="small muted thread-body" style={{ margin: 0, paddingLeft: 12, borderLeft: '3px solid var(--border)' }}>{report.target.excerpt}</blockquote>
          <div className="row" style={{ gap: 6 }}>
            <Link className="btn btn-ghost btn-sm" href={`/community/${report.target.threadId}${report.target.type === 'REPLY' ? `#reply-${report.target.id}` : ''}`}>Open in context</Link>
            {!report.target.isHidden && <Button variant="danger" size="sm" disabled={busy} onClick={() => void run(() => hide(report))}><EyeOff size={14} aria-hidden="true" /> Hide content</Button>}
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => resolve(report))}><Check size={14} aria-hidden="true" /> Dismiss report</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ExperienceQueue({ experiences }: { experiences: ExperienceRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const { busy, run } = useSingleAction();
  const confirm = useConfirm();

  const review = async (item: ExperienceRow, action: 'APPROVE' | 'REJECT') => {
    let note: string | null = null;
    if (action === 'REJECT') {
      const answer = await confirm({ title: 'Reject this experience?', description: 'The author is notified with your note.', confirmLabel: 'Reject', tone: 'danger', requireReason: { label: 'Note to the author', optional: true, maxLength: 300, placeholder: 'e.g. Please remove the interviewer’s name' } });
      if (!answer.confirmed) return;
      note = answer.reason || null;
    }
    const result = await request(`/api/careers/experiences/${item.id}`, { method: 'PATCH', body: { action, note } });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success(action === 'APPROVE' ? 'Published' : 'Rejected');
    router.refresh();
  };

  if (experiences.length === 0) return <EmptyState icon={MessageSquareQuote} title="No experiences waiting" description="New interview experiences appear here for review." />;
  return (
    <ul className="stack stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {experiences.map(item => (
        <li key={item.id} className="card stack stack-sm">
          <div className="row" style={{ gap: 8 }}>
            <strong>{item.company}</strong>
            {item.role && <span className="badge">{item.role}</span>}
            {item.year && <span className="badge">{item.year}</span>}
            <span className="tiny muted">by {item.authorName ?? 'a student'} · {timeAgo(item.createdAt)}</span>
          </div>
          <h3 className="h5">{item.title}</h3>
          <details><summary className="small">Read full text</summary><p className="small thread-body" style={{ marginTop: 8 }}>{item.content}</p></details>
          <p className="tiny muted">Check for personal details, confidential test content and plausibility before publishing.</p>
          <div className="row" style={{ gap: 6 }}>
            <Button variant="brand" size="sm" disabled={busy} onClick={() => void run(() => review(item, 'APPROVE'))}><Check size={14} aria-hidden="true" /> Publish</Button>
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => review(item, 'REJECT'))}><X size={14} aria-hidden="true" /> Reject</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Suggested teacher cabins. Nothing shows to students until approved here. */
export function CabinQueue({ cabins }: { cabins: CabinRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const { busy, run } = useSingleAction();
  const review = async (item: CabinRow, action: 'APPROVE' | 'REJECT') => {
    const result = await request(`/api/rooms/cabins/${item.id}`, { method: 'PATCH', body: { action } });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success(action === 'APPROVE' ? 'Cabin published' : 'Cabin rejected');
    router.refresh();
  };
  if (cabins.length === 0) return <EmptyState icon={MapPin} title="No cabins waiting" description="Cabins students suggest in Find a teacher appear here for review." />;
  return (
    <ul className="stack stack-sm" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {cabins.map(item => (
        <li key={item.id} className="card stack stack-sm">
          <div className="row" style={{ gap: 8 }}>
            <strong>{item.teacherName}</strong>
            <span className="badge">Sector {item.campus}</span>
            <span className="tiny muted">by {item.submitterName ?? 'a student'}{item.showCredit ? '' : ' (asked not to be named)'} · {timeAgo(item.createdAt)}</span>
          </div>
          <p style={{ margin: 0 }}>Cabin: <strong>{item.cabin}</strong>{item.current && <span className="small muted"> (now shown: {item.current})</span>}</p>
          <p className="tiny muted">Publish only a real room or block. Reject phone numbers, jokes and anything personal.</p>
          <div className="row" style={{ gap: 6 }}>
            <Button variant="brand" size="sm" disabled={busy} onClick={() => void run(() => review(item, 'APPROVE'))}><Check size={14} aria-hidden="true" /> Publish</Button>
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void run(() => review(item, 'REJECT'))}><X size={14} aria-hidden="true" /> Reject</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
