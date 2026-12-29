'use client';

import { useState } from 'react';
import { initials } from './display';

/** The student's Google photo in a brass ring, or their initials when there is none or it will not load. */
export function PersonAvatar({ name, photo, size }: { name: string | null | undefined; photo?: string | null; size?: 'sm' | 'lg' }) {
  const [broken, setBroken] = useState<string | null>(null);
  const shown = photo && broken !== photo ? photo : null;
  return (
    <span className={`avatar${size ? ` avatar-${size}` : ''}`} aria-hidden="true">
      {/* A photo that failed before this page woke up never fires onError, so it is also checked once. */}
      {/* eslint-disable-next-line @next/next/no-img-element -- a small photo on Google's own host */}
      {shown ? <img src={shown} alt="" referrerPolicy="no-referrer" onError={() => setBroken(shown)} ref={img => { if (img?.complete && img.naturalWidth === 0) setBroken(shown); }} /> : initials(name)}
    </span>
  );
}
