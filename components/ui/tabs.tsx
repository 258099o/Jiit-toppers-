'use client';

import { useEffect, useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';

export type TabOption<T extends string> = { value: T; label: ReactNode; count?: number; icon?: ReactNode };

/**
 * Tracks an active control inside a horizontal pill group and slides a single
 * shared indicator element ("moving train") cleanly via GPU transform & width.
 */
export function useSlidingTrain(
  containerRef: RefObject<HTMLElement | null>,
  trainRef: RefObject<HTMLElement | null>,
  activeSelector: string,
  activeKey: string | number,
) {
  const placedNodeRef = useRef<HTMLElement | null>(null);
  const placedKeyRef = useRef<string | number | null>(null);

  const positionTrain = (animate: boolean) => {
    const container = containerRef.current;
    const train = trainRef.current;
    const active = container?.querySelector<HTMLElement>(activeSelector);
    if (!container || !train || !active) return;

    if (!animate) train.style.transition = 'none';
    train.style.width = `${active.offsetWidth}px`;
    train.style.height = `${active.offsetHeight}px`;
    train.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
    train.style.opacity = '1';

    if (!animate) {
      void train.offsetWidth;
      train.style.transition = '';
    }
  };

  useLayoutEffect(() => {
    const container = containerRef.current;
    const active = container?.querySelector<HTMLElement>(activeSelector);
    if (!container || !active) return;
    const isSameNode = placedNodeRef.current === container;
    if (isSameNode && placedKeyRef.current === activeKey) return;
    placedNodeRef.current = container;
    placedKeyRef.current = activeKey;
    positionTrain(isSameNode);
  });

  const observedRef = useRef<HTMLElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || observedRef.current === container) return;
    observerRef.current?.disconnect();
    observedRef.current = container;
    let prevWidth = container.clientWidth;
    const ro = new ResizeObserver(() => {
      if (container.clientWidth !== prevWidth) {
        prevWidth = container.clientWidth;
        positionTrain(false);
      }
    });
    ro.observe(container);
    observerRef.current = ro;
  });

  useEffect(() => () => {
    observerRef.current?.disconnect();
    observerRef.current = null;
  }, []);

  useEffect(() => {
    const active = containerRef.current?.querySelector<HTMLElement>(activeSelector);
    active?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [containerRef, activeSelector, activeKey]);
}

/**
 * Segmented tab list with a single persistent sliding orange train indicator
 * and roving arrow-key navigation (WAI-ARIA tabs pattern).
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
  const trainRef = useRef<HTMLSpanElement | null>(null);

  useSlidingTrain(listRef, trainRef, '[aria-selected="true"]', value);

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
      <span ref={trainRef} className="tab-indicator tab-train" aria-hidden="true" />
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
    <div id={`${idPrefix}-panel-${value}`} role="tabpanel" aria-labelledby={`${prefixPanel(idPrefix)}-tab-${value}`} tabIndex={0} style={{ outline: 'none' }}>
      {children}
    </div>
  );
}

function prefixPanel(idPrefix: string) {
  return idPrefix;
}
