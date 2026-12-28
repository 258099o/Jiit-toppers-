'use client';

import { useEffect, useState } from 'react';
import { request } from '@/lib/client/request';

type Sharers = { contributors: { name: string; approved: number; you: boolean }[]; myApproved: number };

/** Students whose shared files were approved. Shown to signed-in students only. */
export function TopSharers() {
  const [data, setData] = useState<Sharers | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void request<Sharers>('/api/resources?limit=1', { signal: controller.signal }).then(result => { if (result.ok && !controller.signal.aborted) setData(result.data); });
    return () => controller.abort();
  }, []);
  if (!data?.contributors?.length) return null;
  return (
    <section className="card stack stack-sm" aria-labelledby="sharers-title">
      <h2 className="h4" id="sharers-title">Thanks to these students</h2>
      <ol className="popular-list">
        {data.contributors.map((entry, index) => <li key={`${entry.name}-${index}`}><span className={entry.you ? 'strong' : undefined}>{entry.name}{entry.you ? ' (you)' : ''}</span><span className="small muted">{entry.approved} {entry.approved === 1 ? 'file' : 'files'}</span></li>)}
      </ol>
      {data.myApproved > 0 && <p className="small">You have shared {data.myApproved} approved {data.myApproved === 1 ? 'file' : 'files'}.</p>}
    </section>
  );
}
