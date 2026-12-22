'use client';

import dynamic from 'next/dynamic';

/**
 * The attendance calculator sits far below the fold on the landing page, so
 * its code is split out and fetched separately, with a stone-coloured
 * placeholder of the same height while it loads.
 */
export const LazyAttendance = dynamic(() => import('./hero-attendance').then(mod => mod.HeroAttendance), {
  loading: () => <div className="skeleton" style={{ height: 320, borderRadius: 10 }} aria-hidden="true" />,
});
