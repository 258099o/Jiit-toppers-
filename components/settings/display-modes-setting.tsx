'use client';

import { useEffect, useState } from 'react';
import { Switch } from '@/components/ui/interactive';
import { DISPLAY_EVENT, isModeOn, setMode, type DisplayMode } from '@/lib/client/display-modes';

const ROWS: Array<{ mode: DisplayMode; label: string; hint: string }> = [
  { mode: 'calm', label: 'Focus mode', hint: 'Hide the 3D fort, Topper and effects. Shortcut: F.' },
  { mode: 'reading', label: 'Reading mode', hint: 'Larger text with more space between lines. Shortcut: R.' },
];

/** Focus and reading mode, kept on this device. */
export function DisplayModesSetting() {
  const [state, setState] = useState<Record<DisplayMode, boolean>>({ calm: false, reading: false });
  useEffect(() => {
    const read = () => setState({ calm: isModeOn('calm'), reading: isModeOn('reading') });
    const t = window.setTimeout(read, 0);
    window.addEventListener(DISPLAY_EVENT, read);
    return () => { window.clearTimeout(t); window.removeEventListener(DISPLAY_EVENT, read); };
  }, []);
  return (
    <div className="stack stack-sm">
      {ROWS.map(row => (
        <div key={row.mode} className="row" style={{ justifyContent: 'space-between', gap: 12 }}>
          <div><span className="strong small">{row.label}</span><p className="tiny muted" style={{ margin: 0 }}>{row.hint}</p></div>
          <Switch checked={state[row.mode]} label={row.label} onChange={value => setMode(row.mode, value)} />
        </div>
      ))}
    </div>
  );
}
