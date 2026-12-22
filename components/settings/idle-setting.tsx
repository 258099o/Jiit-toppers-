'use client';

import { useEffect, useState } from 'react';
import { IDLE_CHOICES, IDLE_DEFAULT_MIN, IDLE_KEY, idleMinutes } from '@/lib/client/idle';

/** How long before an idle session signs itself out. Follows the account. */
export function IdleSetting() {
  const [minutes, setMinutes] = useState<number>(IDLE_DEFAULT_MIN);
  useEffect(() => {
    const read = () => setMinutes(idleMinutes());
    const first = window.setTimeout(read, 0);
    window.addEventListener('storage', read);
    return () => { window.clearTimeout(first); window.removeEventListener('storage', read); };
  }, []);
  return (
    <label className="field" style={{ maxWidth: 320 }}>
      <span className="field-label">Sign me out after no activity for</span>
      <select
        className="input"
        value={minutes}
        onChange={event => {
          const value = Number(event.target.value);
          setMinutes(value);
          try {
            window.localStorage.setItem(IDLE_KEY, JSON.stringify(value));
            window.dispatchEvent(new CustomEvent('jiit-local-storage-change', { detail: IDLE_KEY }));
          } catch { /* storage blocked */ }
        }}
      >
        {IDLE_CHOICES.map(choice => <option key={choice.minutes} value={choice.minutes}>{choice.label}</option>)}
      </select>
    </label>
  );
}
