'use client';

import { useEffect, useState } from 'react';

/** Keep text input responsive while delaying expensive local filtering or network work. */
export function useDebouncedValue<T>(value: T, delayMs = 180): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), Math.max(0, delayMs));
    return () => window.clearTimeout(timeout);
  }, [value, delayMs]);

  return debounced;
}
