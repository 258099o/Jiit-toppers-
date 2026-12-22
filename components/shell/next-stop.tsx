'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { LANDMARKS, type LandmarkKey } from '@/components/landing/landmarks';
import { primaryNav } from '@/lib/site/nav';

/**
 * At the foot of each section: the next part of the fort, so the site reads
 * as one walk through the fort rather than a pile of pages.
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
    <nav className="next-stop" aria-label="Next part of the fort">
      <div className="container">
        <Link href={next.href} className="next-stop-card">
          <svg viewBox="-80 -120 160 128" aria-hidden="true" className="next-stop-art">
            <path d="M-76 4H76" className="fp-line" />
            {place.art}
          </svg>
          <span className="next-stop-text">
            <span className="next-stop-kicker">{last ? 'Back to the gate' : `Next: ${place.place}`}</span>
            <strong>{next.label}</strong>
            <span className="small muted">{next.description}</span>
          </span>
          <ArrowRight className="next-stop-go" size={22} aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
}
