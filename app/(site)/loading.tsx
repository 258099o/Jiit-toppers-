import { SkeletonCard } from '@/components/ui/display';

/** Route loading: the fort gates swing open while the page arrives. */
export default function Loading() {
  return (
    <div className="container stack stack-lg" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="gate-loader" aria-hidden="true">
        <svg viewBox="-60 -86 120 90" width="150" height="112">
          <rect x="-56" y="-78" width="22" height="78" className="fp-stone" />
          <rect x="34" y="-78" width="22" height="78" className="fp-stone" />
          <rect x="-34" y="-62" width="68" height="62" className="fp-stone-2" />
          <path d="M-22 0V-30Q-22 -50 0 -54Q22 -50 22 -30V0Z" className="fp-window" />
          <path d="M-22 0V-30Q-22 -50 0 -54V0Z" className="fp-indigo gate-door gate-door-l" />
          <path d="M22 0V-30Q22 -50 0 -54V0Z" className="fp-indigo gate-door gate-door-r" />
        </svg>
        <span>Opening the gates…</span>
      </div>
      <div className="grid grid-3" aria-hidden="true">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
