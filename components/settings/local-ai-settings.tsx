'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { Cpu, Trash2, X } from 'lucide-react';
import { LOCAL_AI_SIZE, cancelLocalAi, detectLocalAi, enableLocalAi, getLocalAi, getLocalAiServer, removeLocalAi, subscribeLocalAi } from '@/lib/client/local-ai';

/** Turn Topper's free on-device AI on or off, and see what it is using. */
export function LocalAiSettings() {
  const ai = useSyncExternalStore(subscribeLocalAi, getLocalAi, getLocalAiServer);
  useEffect(() => { void detectLocalAi(); }, []);

  return (
    <div className="stack stack-sm">
      <p className="small" role="status" style={{ margin: 0 }}>
        {ai.status === 'ready' ? <>On: {ai.note}. Study questions are answered on this device; nothing is sent anywhere.</>
          : ai.status === 'loading' ? <>Loading… {ai.progress}%</>
          : ai.status === 'unsupported' ? ai.note
          : ai.status === 'error' ? <>Couldn&apos;t start: {ai.note}</>
          : ai.status === 'unknown' ? 'Checking this device…'
          : <>Off. Turning it on downloads an open-source model ({LOCAL_AI_SIZE}, one time; use Wi-Fi). It then works offline and for free.</>}
      </p>
      {ai.status === 'loading' && (
        <div className="topper-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ai.progress} aria-label="Downloading the free AI">
          <span style={{ width: `${ai.progress}%`, position: 'absolute', inset: '0 auto 0 0', background: 'var(--honey-500)' }} />
        </div>
      )}
      <div className="row" style={{ gap: 8 }}>
        {ai.status === 'loading' && (
          <button type="button" className="btn btn-soft btn-sm" onClick={() => void cancelLocalAi()}><X size={14} aria-hidden="true" /> Cancel download</button>
        )}
        {(ai.status === 'off' || ai.status === 'error') && (
          <button type="button" className="btn btn-brand btn-sm" onClick={() => void enableLocalAi()}><Cpu size={14} aria-hidden="true" /> Turn on free AI</button>
        )}
        {ai.status === 'ready' && ai.engine === 'webllm' && (
          <button type="button" className="btn btn-soft btn-sm" onClick={() => void removeLocalAi()}><Trash2 size={14} aria-hidden="true" /> Remove the model from this device</button>
        )}
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>Uses Chrome&apos;s built-in model when your browser has one, otherwise Qwen3 1.7B (Apache-2.0) through WebLLM. Needs WebGPU: Chrome or Edge on a laptop, or a recent Android phone.</p>
    </div>
  );
}
