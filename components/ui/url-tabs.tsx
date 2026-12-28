'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Tabs, TabPanel, type TabOption } from './tabs';

/**
 * Tabs whose selection stays synced with `?tab=` so every view is linkable
 * without forcing a full server round-trip when switching already-rendered tabs.
 */
export function UrlTabs<T extends string>({
  options,
  panels,
  initial,
  label,
  idPrefix,
}: {
  options: TabOption<T>[];
  panels: Record<T, ReactNode>;
  initial: T;
  label: string;
  idPrefix: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const fromUrl = params.get('tab');
  const urlValue = (options.some(option => option.value === fromUrl) ? fromUrl : initial) as T;

  const [selected, setSelected] = useState<{ value: T; from: T }>({ value: urlValue, from: urlValue });
  const value = selected.from === urlValue ? selected.value : urlValue;

  useEffect(() => {
    const onPopState = () => {
      const next = new URLSearchParams(window.location.search).get('tab');
      const resolved = (options.some(option => option.value === next) ? next : initial) as T;
      setSelected({ value: resolved, from: resolved });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [initial, options]);

  const change = (next: T) => {
    if (next === value) return;
    setSelected({ value: next, from: urlValue });
    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      search.set('tab', next);
      const nextUrl = `${pathname}?${search.toString()}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  };

  return (
    <div className="stack stack-lg">
      <div className="tabs-scroll">
        <Tabs value={value} onChange={change} options={options} label={label} idPrefix={idPrefix} />
      </div>
      <motion.div
        key={value}
        initial={{ opacity: 0.75, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
      >
        <TabPanel idPrefix={idPrefix} value={value}>{panels[value]}</TabPanel>
      </motion.div>
    </div>
  );
}
