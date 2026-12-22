import { SkeletonCard } from '@/components/ui/display';

/** Route loading: a trail inks itself toward Topper while the page arrives. */
export default function Loading() {
  return (
    <div className="container stack stack-lg" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="map-loader" aria-hidden="true">
        <svg viewBox="0 0 240 70" width="240" height="70">
          <path className="map-loader-trail" d="M8 56 C40 56 50 20 86 22 S130 58 160 50 S200 24 214 30" pathLength={1} />
          <g transform="translate(222 30)">
            <ellipse rx="11" ry="13" fill="#1f4482" />
            <ellipse cy="5" rx="7" ry="6" fill="#f7efdc" />
            <circle cx="-4" cy="-3" r="3.8" fill="#fffbf1" /><circle cx="4" cy="-3" r="3.8" fill="#fffbf1" />
            <circle cx="-4" cy="-3" r="1.7" fill="#172a4e" /><circle cx="4" cy="-3" r="1.7" fill="#172a4e" />
            <path d="M0 0 L-2 2.6 L0 4.8 L2 2.6Z" fill="#e9b320" />
          </g>
        </svg>
        <span>Finding the way…</span>
      </div>
      <div className="grid grid-3" aria-hidden="true">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
