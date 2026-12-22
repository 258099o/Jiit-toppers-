'use client';

import { useEffect, useState } from 'react';
import { PERFORMANCE_KEY } from '@/lib/site/intro-script';

type Choice = 'auto' | 'full' | 'lite';
const CHOICES: Array<{ value: Choice; label: string; hint: string }> = [
  { value: 'auto', label: 'Automatic', hint: 'Lite on low-memory phones, Data Saver and slow networks' },
  { value: 'full', label: 'Full', hint: '3D fort, effects and animations' },
  { value: 'lite', label: 'Lite', hint: 'Fastest: no 3D fort or blur, uses less battery and data' },
];

/** Full or lite site. Kept per device, since it is about this device's power. */
export function PerformanceSetting() {
  const [choice, setChoice] = useState<Choice>('auto');
  const [lite, setLite] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = JSON.parse(window.localStorage.getItem(PERFORMANCE_KEY) ?? '"auto"');
        setChoice(raw === 'full' || raw === 'lite' ? raw : 'auto');
      } catch { /* default */ }
      setLite(document.documentElement.classList.contains('lite'));
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const pick = (value: Choice) => {
    setChoice(value);
    try {
      if (value === 'auto') window.localStorage.removeItem(PERFORMANCE_KEY);
      else window.localStorage.setItem(PERFORMANCE_KEY, JSON.stringify(value));
    } catch { /* storage blocked */ }
    // The 3D scene is set up once per page load; reload to apply cleanly.
    window.location.reload();
  };

  return (
    <fieldset className="stack stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="field-label">Performance</legend>
      <div className="chip-group" role="radiogroup" aria-label="Performance">
        {CHOICES.map(item => (
          <button key={item.value} type="button" role="radio" aria-checked={choice === item.value} className="chip" data-active={choice === item.value || undefined} title={item.hint} onClick={() => pick(item.value)}>
            {item.label}
          </button>
        ))}
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>{CHOICES.find(item => item.value === choice)?.hint}. This device is using the {lite ? 'lite' : 'full'} site.</p>
    </fieldset>
  );
}
