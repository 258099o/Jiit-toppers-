'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { CheckCircle2, EyeOff, Eye, Flag, Pencil, Trash2 } from 'lucide-react';
import { DiscussionForm } from '@/components/community/discussion-form';
import type { CATEGORY_LABEL } from '@/lib/site/community';
import { useSingleAction } from '@/components/use-single-action';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';

type Target = { type: 'DISCUSSION' | 'REPLY'; id: string };

function useActions() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const { busy, run } = useSingleAction();

  const report = async (target: Target) => {
    const answer = await confirm({
      title: target.type === 'DISCUSSION' ? 'Report this thread?' : 'Report this reply?',
      description: 'Moderators will review it. Reports are anonymous to the author.',
      confirmLabel: 'Send report',
      requireReason: { label: 'What is wrong? (at least 5 characters)', placeholder: 'Spam, harassment, personal information, cheating…', maxLength: 500 },
    });
    if (!answer.confirmed) return;
    if (answer.reason.trim().length < 5) { toast.error('Please describe the problem in a few words.'); return; }
    const result = await request<{ duplicate?: boolean }>('/api/community/reports', { method: 'POST', body: { targetType: target.type, targetId: target.id, reason: answer.reason.trim() } });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success(result.data.duplicate ? 'You already reported this. Thanks!' : 'Thanks, a moderator will take a look.');
  };

  const moderate = async (target: Target, action: 'HIDE' | 'UNHIDE') => {
    const answer = await confirm({
      title: action === 'HIDE' ? 'Hide this content?' : 'Restore this content?',
      description: action === 'HIDE' ? 'It will be hidden from students and the author will be notified.' : 'It will be visible to everyone again.',
      confirmLabel: action === 'HIDE' ? 'Hide' : 'Restore',
      tone: action === 'HIDE' ? 'danger' : 'default',
      requireReason: action === 'HIDE' ? { label: 'Reason shown to the author', optional: true, maxLength: 300 } : undefined,
    });
    if (!answer.confirmed) return;
    const result = await request('/api/community/moderate', { method: 'POST', body: { targetType: target.type, targetId: target.id, action, reason: answer.reason || null } });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success(action === 'HIDE' ? 'Hidden' : 'Restored');
    router.refresh();
  };

  return { router, toast, confirm, report, moderate, busy, run };
}

export function ThreadActions({ discussion, isAuthor, isModerator, signedIn }: {
  discussion: { id: string; title: string; body: string; category: keyof typeof CATEGORY_LABEL; tags: string[]; isHidden: boolean };
  isAuthor: boolean;
  isModerator: boolean;
  signedIn: boolean;
}) {
  const { router, toast, confirm, report, moderate, busy, run } = useActions();
  const [editing, setEditing] = useState(false);

  const remove = async () => {
    const answer = await confirm({ title: 'Delete this thread?', description: 'The thread and all its replies will be permanently deleted.', confirmLabel: 'Delete thread', tone: 'danger' });
    if (!answer.confirmed) return;
    const result = await request(`/api/community/discussions/${discussion.id}`, { method: 'DELETE' });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success('Thread deleted');
    router.push('/community');
    router.refresh();
  };

  if (!signedIn) return null;
  return (
    <div className="row" style={{ gap: 4 }}>
      {isAuthor && <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil size={14} aria-hidden="true" /> Edit</Button>}
      {(isAuthor || isModerator) && <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(remove)}><Trash2 size={14} aria-hidden="true" /> Delete</Button>}
      {!isAuthor && <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(() => report({ type: 'DISCUSSION', id: discussion.id }))}><Flag size={14} aria-hidden="true" /> Report</Button>}
      {isModerator && (discussion.isHidden
        ? <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(() => moderate({ type: 'DISCUSSION', id: discussion.id }, 'UNHIDE'))}><Eye size={14} aria-hidden="true" /> Restore</Button>
        : <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(() => moderate({ type: 'DISCUSSION', id: discussion.id }, 'HIDE'))}><EyeOff size={14} aria-hidden="true" /> Hide</Button>)}
      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit thread" size="lg">
        <DiscussionForm initial={discussion} onDone={() => setEditing(false)} />
      </Dialog>
    </div>
  );
}

export function ReplyActions({ reply, discussionId, isAuthor, isModerator, canAccept, isAccepted, signedIn }: {
  reply: { id: string; body: string; isHidden: boolean };
  discussionId: string;
  isAuthor: boolean;
  isModerator: boolean;
  canAccept: boolean;
  isAccepted: boolean;
  signedIn: boolean;
}) {
  const { router, toast, confirm, report, moderate, busy, run } = useActions();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(reply.body);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const accept = async () => {
    const result = await request(`/api/community/discussions/${discussionId}/accept`, { method: 'POST', body: { replyId: isAccepted ? null : reply.id } });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success(isAccepted ? 'Accepted answer cleared' : 'Marked as the accepted answer');
    router.refresh();
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    const result = await request(`/api/community/replies/${reply.id}`, { method: 'PATCH', body: { body } });
    setSaving(false);
    if (!result.ok) { setError(messageFor(result)); return; }
    setEditing(false);
    toast.success('Reply updated');
    router.refresh();
  };

  const remove = async () => {
    const answer = await confirm({ title: 'Delete this reply?', description: 'This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' });
    if (!answer.confirmed) return;
    const result = await request(`/api/community/replies/${reply.id}`, { method: 'DELETE' });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    toast.success('Reply deleted');
    router.refresh();
  };

  if (!signedIn) return null;
  return (
    <>
      <div className="row" style={{ gap: 2 }}>
        {canAccept && !reply.isHidden && (
          <Button variant={isAccepted ? 'soft' : 'ghost'} size="xs" disabled={busy} onClick={() => void run(accept)} aria-pressed={isAccepted}>
            <CheckCircle2 size={13} aria-hidden="true" /> {isAccepted ? 'Accepted' : 'Accept answer'}
          </Button>
        )}
        {isAuthor && <Button variant="ghost" size="xs" onClick={() => setEditing(true)}><Pencil size={13} aria-hidden="true" /> Edit</Button>}
        {(isAuthor || isModerator) && <Button variant="ghost" size="xs" disabled={busy} onClick={() => void run(remove)}><Trash2 size={13} aria-hidden="true" /> Delete</Button>}
        {!isAuthor && <Button variant="ghost" size="xs" disabled={busy} onClick={() => void run(() => report({ type: 'REPLY', id: reply.id }))}><Flag size={13} aria-hidden="true" /> Report</Button>}
        {isModerator && (reply.isHidden
          ? <Button variant="ghost" size="xs" disabled={busy} onClick={() => void run(() => moderate({ type: 'REPLY', id: reply.id }, 'UNHIDE'))}><Eye size={13} aria-hidden="true" /> Restore</Button>
          : <Button variant="ghost" size="xs" disabled={busy} onClick={() => void run(() => moderate({ type: 'REPLY', id: reply.id }, 'HIDE'))}><EyeOff size={13} aria-hidden="true" /> Hide</Button>)}
      </div>
      <Dialog open={editing} onClose={() => setEditing(false)} title="Edit reply" footer={<><Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button><Button variant="brand" type="submit" form={`edit-${reply.id}`} loading={saving} disabled={body.trim().length < 2}>Save</Button></>}>
        <form id={`edit-${reply.id}`} onSubmit={save}>
          <label className="field"><span className="sr-only">Reply</span><textarea className="input" rows={7} maxLength={6000} value={body} aria-invalid={Boolean(error) || undefined} onChange={e => setBody(e.target.value)} />{error && <span className="field-error" role="alert">{error}</span>}</label>
        </form>
      </Dialog>
    </>
  );
}

const ReplyDraft = createContext<{
  body: string;
  parent: { id: string; author: string } | null;
  setParent: (value: { id: string; author: string } | null) => void;
  change: (value: string) => void;
  field: React.RefObject<HTMLTextAreaElement | null>;
} | null>(null);

export function ReplyDraftProvider({ children }: { children: ReactNode }) {
  const [body, change] = useState('');
  const [parent, setParent] = useState<{ id: string; author: string } | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  return <ReplyDraft.Provider value={{ body, parent, setParent, change, field }}>{children}</ReplyDraft.Provider>;
}

export function QuoteReply({ author, excerpt }: { author: string; excerpt: string }) {
  const draft = useContext(ReplyDraft);
  if (!draft) return null;
  const quote = '> ' + author + ' — ' + excerpt.replace(/\s+/g, ' ').trim() + '\n\n';
  const full = draft.body.length + quote.length > 6000;
  return <button type="button" className="btn btn-ghost" disabled={full}
    title={full ? 'Shorten your draft to add a quote' : 'Quote this reply'}
    onClick={() => {
      if (draft.field.current?.disabled) return;
      draft.change(quote + draft.body);
      draft.field.current?.focus();
    }}>Quote reply</button>;
}

export function ReplyTo({ id, author }: { id: string; author: string }) {
  const draft = useContext(ReplyDraft);
  if (!draft) return null;
  return <button type="button" className="btn btn-ghost" onClick={() => {
    if (draft.field.current?.disabled) return;
    draft.setParent({ id, author });
    draft.field.current?.focus();
  }}>Reply</button>;
}

export function ReplyComposer({ discussionId }: { discussionId: string }) {
  const router = useRouter();
  const toast = useToast();
  const { body, parent, setParent, change: setBody, field } = useContext(ReplyDraft)!;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const sending = useRef(false);
  // The same key for the same text, so a retry after a lost answer never posts twice.
  const key = useRef<{ text: string; id: string } | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current) return;
    const fingerprint = JSON.stringify([body, parent?.id]);
    if (key.current?.text !== fingerprint) key.current = { text: fingerprint, id: crypto.randomUUID() };
    sending.current = true;
    setSaving(true);
    setError('');
    const result = await request(`/api/community/discussions/${discussionId}/replies`, { method: 'POST', body: { body, ...(parent ? { parentId: parent.id } : {}) }, idempotencyKey: key.current.id });
    sending.current = false;
    setSaving(false);
    if (!result.ok) { setError(messageFor(result)); return; }
    key.current = null;
    setBody('');
    setParent(null);
    toast.success('Reply posted');
    router.refresh();
  };

  return (
    <form className="card stack" onSubmit={submit} noValidate>
      {parent && <div className="row-between small"><span>Replying to {parent.author}</span><Button variant="ghost" size="sm" disabled={saving} onClick={() => setParent(null)}>Cancel reply target</Button></div>}
      <label className="field">
        <span>Your reply</span>
        <textarea ref={field} disabled={saving} className="input" rows={5} maxLength={6000} value={body} aria-invalid={Boolean(error) || undefined} onChange={e => { key.current = null; setError(''); setBody(e.target.value); }} placeholder="Be specific and kind. Share sources where you can." />
        {error && <span className="field-error" role="alert">{error}</span>}
      </label>
      <Button variant="brand" type="submit" loading={saving} disabled={body.trim().length < 2} style={{ justifySelf: 'start' }}>Post reply</Button>
    </form>
  );
}
