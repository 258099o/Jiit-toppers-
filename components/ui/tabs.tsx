'use client';

import { motion } from 'motion/react';
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

export type TabOption<T extends string> = { value: T; label: ReactNode; count?: number; icon?: ReactNode };

/**
 * Segmented tab list with an animated sliding indicator and roving
 * arrow-key navigation (WAI-ARIA tabs pattern).
 */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
  idPrefix,
}: {
  value: T;
  onChange: (value: T) => void;
  options: TabOption<T>[];
  label: string;
  idPrefix?: string;
}) {
  const generated = useId();
  const prefix = idPrefix ?? generated;
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const selectedTab = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    selectedTab?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' });
  }, [value]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = options.findIndex(option => option.value === value);
    let next = -1;
    if (event.key === 'ArrowRight') next = (index + 1) % options.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = options.length - 1;
    if (next < 0) return;
    event.preventDefault();
    onChange(options[next].value);
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons?.[next]?.focus();
  };

  return (
    <div ref={listRef} className="tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            id={`${prefix}-tab-${option.value}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={selected}
            aria-controls={`${prefix}-panel-${option.value}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
          >
            {selected && <motion.span layoutId={`${prefix}-indicator`} className="tab-indicator" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            {option.icon && <span aria-hidden="true" style={{ display: 'inline-flex' }}>{option.icon}</span>}
            <span>{option.label}</span>
            {typeof option.count === 'number' && <span className="tab-count">{option.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idPrefix, value, children }: { idPrefix: string; value: string; children: ReactNode }) {
  return (
    <div id={`${idPrefix}-panel-${value}`} role="tabpanel" aria-labelledby={`${idPrefix}-tab-${value}`} tabIndex={0} style={{ outline: 'none' }}>
      {children}
    </div>
  );
}
