'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Download, LogOut, RotateCcw, Trash2 } from 'lucide-react';
import { useConfirm } from '@/components/ui/confirm';
import { Dialog } from '@/components/ui/dialog';
import { Button, Switch } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';

type Prefs = { notifyReplies: boolean; notifyModeration: boolean; notifyAnnouncements: boolean };

const ROWS: { key: keyof Prefs; label: string; hint: string }[] = [
  { key: 'notifyReplies', label: 'Replies and accepted answers', hint: 'When someone replies to your thread or accepts your answer.' },
  { key: 'notifyModeration', label: 'Moderation updates', hint: 'When your post, resource or experience is reviewed.' },
  { key: 'notifyAnnouncements', label: 'Campus announcements', hint: 'When moderators publish a new announcement.' },
];

/** In-app notification preferences, saved immediately and rolled back if saving fails. */
export function NotificationPreferences({ initial }: { initial: Prefs }) {
  const toast = useToast();
  const [prefs, setPrefs] = useState(initial);

  const toggle = async (key: keyof Prefs, value: boolean) => {
    const previous = prefs;
    setPrefs({ ...prefs, [key]: value });
    const result = await request('/api/settings/preferences', { method: 'PATCH', body: { [key]: value } });
    if (!result.ok) { setPrefs(previous); toast.error(messageFor(result)); }
  };

  return (
    <ul className="list">
      {ROWS.map(row => (
        <li key={row.key} className="list-item">
          <div className="list-item-body"><div className="list-item-title">{row.label}</div><div className="list-item-meta">{row.hint}</div></div>
          <Switch checked={prefs[row.key]} label={row.label} onChange={value => void toggle(row.key, value)} />
        </li>
      ))}
    </ul>
  );
}

export function ResetDashboard() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const reset = async () => {
    setBusy(true);
    const result = await request('/api/settings/preferences', { method: 'PATCH', body: { dashboardWidgets: [] } });
    setBusy(false);
    if (result.ok) toast.success('Dashboard reset to the default layout'); else toast.error(messageFor(result));
  };
  return <Button variant="secondary" loading={busy} onClick={() => void reset()}><RotateCcw size={15} aria-hidden="true" /> Reset dashboard layout</Button>;
}

export function DataActions() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const signOutEverywhere = async () => {
    const answer = await confirm({ title: 'Sign out of all devices?', description: 'Every session, including this one, will be signed out.', confirmLabel: 'Sign out everywhere' });
    if (!answer.confirmed) return;
    const result = await request('/api/settings/sessions', { method: 'DELETE' });
    if (!result.ok) { toast.error(messageFor(result)); return; }
    router.push('/sign-in');
    router.refresh();
  };

  const deleteAccount = async () => {
    setDeleting(true);
    setDeleteError('');
    const result = await request<{ deleted: boolean; authIdentityDeleted: boolean }>('/api/settings/account', { method: 'DELETE', body: { confirm: phrase } });
    setDeleting(false);
    if (!result.ok) { setDeleteError(messageFor(result)); return; }
    window.location.assign(result.data.authIdentityDeleted ? '/?account=deleted' : '/?account=deleted-local');
  };

  return (
    <div className="stack">
      <div className="row" style={{ gap: 8 }}>
        <a className="btn btn-secondary" href="/api/settings/export" download><Download size={15} aria-hidden="true" /> Download my data (JSON)</a>
        <Button variant="secondary" onClick={() => void signOutEverywhere()}><LogOut size={15} aria-hidden="true" /> Sign out of all devices</Button>
      </div>
      <div className="notice notice-danger">
        <Trash2 size={16} aria-hidden="true" />
        <div className="stack stack-sm">
          <strong>Delete account</strong>
          <p className="small">Permanently deletes your profile, academic records, applications, resumes, preferences and notifications. Community posts you wrote stay, shown as from a former member, so threads still make sense.</p>
          <Button variant="danger" size="sm" onClick={() => { setPhrase(''); setDeleteError(''); setDeleteOpen(true); }} style={{ justifySelf: 'start' }}>Delete my account…</Button>
        </div>
      </div>
      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete your account permanently?"
        description="This cannot be undone. Download your data first if you want a copy."
        footer={<><Button variant="ghost" onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" loading={deleting} disabled={phrase !== 'DELETE MY ACCOUNT'} onClick={() => void deleteAccount()}>Delete account</Button></>}
      >
        <label className="field">
          <span>Type <code>DELETE MY ACCOUNT</code> to confirm</span>
          <input className="input" value={phrase} onChange={e => setPhrase(e.target.value)} autoComplete="off" spellCheck={false} />
        </label>
        {deleteError && <p className="field-error" role="alert">{deleteError}</p>}
      </Dialog>
    </div>
  );
}
