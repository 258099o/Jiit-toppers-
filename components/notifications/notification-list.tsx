'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Eraser, Megaphone, MessageCircle, ShieldCheck } from 'lucide-react';
import { EmptyState, SkeletonCard, timeAgo } from '@/components/ui/display';
import { Button } from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast';
import { messageFor, request } from '@/lib/client/request';
import { safeRelativePath } from '@/lib/security/safe-redirect.mjs';

type Item = { id: string; type: 'REPLY' | 'ACCEPTED_ANSWER' | 'MODERATION' | 'ANNOUNCEMENT' | 'SYSTEM'; title: string; body: string | null; href: string | null; readAt: string | null; createdAt: string };

const ICON = { REPLY: MessageCircle, ACCEPTED_ANSWER: CheckCheck, MODERATION: ShieldCheck, ANNOUNCEMENT: Megaphone, SYSTEM: Bell } as const;
const changed = () => window.dispatchEvent(new Event('jt-notifications-changed'));

export function NotificationList() {
  const toast = useToast();
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const result = await request<{ notifications: Item[] }>('/api/notifications');
    if (result.ok) { setItems(result.data.notifications); setError(''); } else setError(messageFor(result));
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const markRead = async (ids: string[] | 'all') => {
    const previous = items;
    const now = new Date().toISOString();
    setItems(current => (current ?? []).map(item => (ids === 'all' || ids.includes(item.id) ? { ...item, readAt: item.readAt ?? now } : item)));
    changed();
    const result = await request('/api/notifications', { method: 'PATCH', body: ids === 'all' ? { all: true } : { ids } });
    if (!result.ok) {
      setItems(previous);
      changed();
      toast.error(messageFor(result));
    }
  };

  const clearRead = async () => {
    const previous = items;
    setItems(current => (current ?? []).filter(item => !item.readAt));
    const result = await request('/api/notifications', { method: 'DELETE' });
    if (!result.ok) {
      setItems(previous);
      toast.error(messageFor(result));
      return;
    }
    toast.success('Read notifications cleared');
  };

  if (error) return <div className="notice notice-danger" role="alert"><div><strong>Could not load notifications.</strong><p className="small">{error}</p></div></div>;
  if (!items) return <SkeletonCard lines={4} />;
  const unread = items.filter(item => !item.readAt).length;

  return (
    <div className="stack">
      <div className="row-between">
        <p className="small muted on-sky">{unread ? `${unread} unread` : 'All caught up'}</p>
        <div className="row" style={{ gap: 8 }}>
          <Button variant="secondary" size="sm" disabled={!unread} onClick={() => void markRead('all')}><CheckCheck size={15} aria-hidden="true" /> Mark all read</Button>
          <Button variant="secondary" size="sm" disabled={items.length === unread} onClick={() => void clearRead()}><Eraser size={15} aria-hidden="true" /> Clear read</Button>
        </div>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={Bell} title="No notifications" description="Replies to your threads, accepted answers and moderation updates show up here." />
      ) : (
        <ul className="list card" style={{ padding: '4px 18px' }}>
          {items.map(item => {
            const Icon = ICON[item.type] ?? Bell;
            const href = item.href ? safeRelativePath(item.href, '') : '';
            const body = (
              <>
                <span className={`icon-tile icon-tile-sm ${item.readAt ? 'icon-tile-ink' : ''}`} aria-hidden="true"><Icon size={15} /></span>
                <div className="list-item-body">
                  <div className="list-item-title">{!item.readAt && <span className="sr-only">Unread: </span>}{item.title}</div>
                  {item.body && <div className="list-item-meta">{item.body}</div>}
                  <div className="tiny muted">{timeAgo(item.createdAt)}</div>
                </div>
                {!item.readAt && <span className="badge badge-accent badge-dot">New</span>}
              </>
            );
            return (
              <li key={item.id} className="list-item" style={{ opacity: item.readAt ? 0.75 : 1 }}>
                {href ? <Link href={href} className="row" style={{ flex: 1, flexWrap: 'nowrap', textDecoration: 'none', color: 'inherit' }} onClick={() => { if (!item.readAt) void markRead([item.id]); }}>{body}</Link> : body}
                {!href && !item.readAt && <Button variant="ghost" size="xs" onClick={() => void markRead([item.id])}>Mark read</Button>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
