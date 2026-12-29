'use client';

import { useRef, useState } from 'react';

/** One action at a time: `busy` turns the buttons off while it runs, and a second press before they redraw is ignored. */
export function useSingleAction() {
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const run = async (work: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    try { await work(); } finally { working.current = false; setBusy(false); }
  };
  return { busy, run };
}
