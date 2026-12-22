'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LANDMARKS, type LandmarkKey } from '@/components/landing/landmarks';
import { primaryNav } from '@/lib/site/nav';

/**
 * At the foot of each section: the next place along the semester route, so
 * the site reads as one journey rather than a pile of pages.
 */
export function NextStop() {
  const pathname = usePathname();
  const index = primaryNav.findIndex(item => pathname === item.href || pathname.startsWith(`${item.href}/`));
  if (index < 0) return null;
  const last = index === primaryNav.length - 1;
  const next = primaryNav[last ? 0 : index + 1];
  const place = LANDMARKS[next.href.slice(1) as LandmarkKey];
  if (!place) return null;

  return (
    <nav className="next-stop" aria-label="Next stop on the map">
      <div className="container">
        <Link href={next.href} className="next-stop-card">
          <svg viewBox="0 0 220 90" aria-hidden="true" className="next-stop-art">
            <path d="M4 80 C40 80 50 56 90 60 S140 82 168 78" pathLength={1} className="next-stop-trail" />
            <ellipse cx="176" cy="80" rx="34" ry="7" className="quest-place-ground" />
            <g transform="translate(176 80) scale(0.95)">{place.art}</g>
          </svg>
          <span className="next-stop-text">
            <span className="next-stop-kicker">{last ? 'Back to the start' : 'Next stop'}</span>
            <strong>{next.label}</strong>
            <span className="small muted">{next.description}</span>
          </span>
        </Link>
      </div>
    </nav>
  );
}
