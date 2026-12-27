'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Coffee, UtensilsCrossed } from 'lucide-react';
import { motion } from 'motion/react';

export type CuisineTab = 'mess' | 'cafe';

/**
 * Pulse-inspired Campus Cuisine header with instant zero-SSR switching
 * between Daily Mess and Annapurna Cafe, keeping `?tab=` synced.
 */
export function CampusCuisineTabs({
  initial,
  cafeCount,
  messPanel,
  cafePanel,
}: {
  initial: CuisineTab;
  cafeCount: number;
  messPanel: ReactNode;
  cafePanel: ReactNode;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const fromUrl = params.get('tab');
  const urlValue: CuisineTab = fromUrl === 'cafe' || fromUrl === 'mess' ? fromUrl : initial;

  const [selected, setSelected] = useState<{ value: CuisineTab; from: CuisineTab }>({
    value: urlValue,
    from: urlValue,
  });
  const value = selected.from === urlValue ? selected.value : urlValue;

  useEffect(() => {
    const onPopState = () => {
      const next = new URLSearchParams(window.location.search).get('tab');
      const resolved: CuisineTab = next === 'cafe' ? 'cafe' : 'mess';
      setSelected({ value: resolved, from: resolved });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const switchTab = (next: CuisineTab) => {
    if (next === value) return;
    setSelected({ value: next, from: urlValue });
    if (typeof window !== 'undefined') {
      const search = new URLSearchParams(window.location.search);
      search.set('tab', next);
      window.history.replaceState(window.history.state, '', `${pathname}?${search.toString()}${window.location.hash}`);
    }
  };

  return (
    <div className="stack stack-lg">
      <header className="page-head-text cuisine-top-header">
        <div className="cuisine-top-copy">
          <p className="eyebrow">SECTOR 62 · 128 DINING</p>
          <h1 className="cuisine-main-title">Campus Cuisine</h1>
        </div>

        <div className="cuisine-mode-switch" role="tablist" aria-label="Switch dining menu">
          <button
            type="button"
            role="tab"
            aria-selected={value === 'mess'}
            className={`cuisine-mode-btn${value === 'mess' ? ' is-active' : ''}`}
            onClick={() => switchTab('mess')}
          >
            <UtensilsCrossed size={15} aria-hidden="true" /> Daily Mess
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={value === 'cafe'}
            className={`cuisine-mode-btn${value === 'cafe' ? ' is-active' : ''}`}
            onClick={() => switchTab('cafe')}
          >
            <Coffee size={15} aria-hidden="true" /> Annapurna Cafe
            <span className="cuisine-mode-count">{cafeCount}</span>
          </button>
        </div>
      </header>

      <motion.div
        key={value}
        initial={{ opacity: 0.78, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      >
        {value === 'mess' ? messPanel : cafePanel}
      </motion.div>
    </div>
  );
}
