'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Tabs, TabPanel, type TabOption } from './tabs';

/**
 * Tabs whose selection lives in `?tab=` so every view is linkable and the
 * browser back button works. Panels are rendered on the server and passed in.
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
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fromUrl = params.get('tab');
  const urlValue = (options.some(option => option.value === fromUrl) ? fromUrl : initial) as T;
  // Optimistic selection, tied to the URL value it was made from. When the URL
  // changes (our replace landing, or back/forward), the URL wins.
  const [selected, setSelected] = useState<{ value: T; from: T }>({ value: urlValue, from: urlValue });
  const value = selected.from === urlValue ? selected.value : urlValue;
  const [, startTransition] = useTransition();

  const change = (next: T) => {
    setSelected({ value: next, from: urlValue });
    const search = new URLSearchParams(params.toString());
    search.set('tab', next);
    startTransition(() => router.replace(`${pathname}?${search.toString()}`, { scroll: false }));
  };

  return (
    <div className="stack stack-lg">
      <div className="tabs-scroll">
        <Tabs value={value} onChange={change} options={options} label={label} idPrefix={idPrefix} />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={value} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
          <TabPanel idPrefix={idPrefix} value={value}>{panels[value]}</TabPanel>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
