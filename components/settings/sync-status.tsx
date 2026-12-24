'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, CloudOff, RefreshCw } from 'lucide-react';
import { SYNC_ITEMS } from '@/lib/sync/keys.mjs';
import { SYNC_NOW_EVENT, SYNC_STATUS_EVENT } from '@/components/shell/sync-agent';

type Status = { state: 'synced' | 'syncing' | 'offline' | 'idle'; at?: number };

/** What follows the student between devices, and when it last synced. */
export function SyncStatus() {
  const [status, setStatus] = useState<Status>({ state: 'idle' });
  const [present, setPresent] = useState<Set<string>>(new Set());

  useEffect(() => {
    const refresh = () => setPresent(new Set(SYNC_ITEMS.filter(item => { try { return window.localStorage.getItem(item.key) !== null; } catch { return false; } }).map(item => item.key)));
    const onStatus = (event: Event) => { setStatus((event as CustomEvent<Status>).detail); refresh(); };
    // Read what this browser already knows once it has painted.
    const first = window.setTimeout(() => {
      try {
        const meta = JSON.parse(window.localStorage.getItem('jt-sync-meta') ?? 'null');
        if (meta?.lastSync) setStatus({ state: 'synced', at: meta.lastSync });
      } catch { /* none yet */ }
      refresh();
    }, 0);
    window.addEventListener(SYNC_STATUS_EVENT, onStatus);
    return () => { window.clearTimeout(first); window.removeEventListener(SYNC_STATUS_EVENT, onStatus); };
  }, []);

  const when = status.at ? new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }).format(status.at) : null;
  return (
    <div className="stack stack-sm">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="small" role="status" style={{ margin: 0 }}>
          {status.state === 'offline' ? <><CloudOff size={15} aria-hidden="true" /> Can&apos;t reach your account right now; changes are kept here and sent later.</>
            : status.state === 'syncing' ? <><RefreshCw size={15} aria-hidden="true" /> Syncing…</>
            : when ? <><CheckCircle2 size={15} aria-hidden="true" className="text-success" /> Synced {when}</>
            : 'Waiting for the first sync.'}
        </p>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => window.dispatchEvent(new Event(SYNC_NOW_EVENT))}><RefreshCw size={14} aria-hidden="true" /> Sync now</button>
      </div>
      <ul className="sync-list">
        {SYNC_ITEMS.map(item => (
          <li key={item.key}><span>{item.label}</span><span className="tiny muted">{present.has(item.key) ? 'Saved' : 'Nothing yet'}</span></li>
        ))}
      </ul>
      <p className="tiny muted" style={{ margin: 0 }}>When you sign out, your personal items are removed from this browser; they stay in your account. Your JIIT portal session never leaves this tab.</p>
    </div>
  );
}
