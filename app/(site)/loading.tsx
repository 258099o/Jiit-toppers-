import { Skeleton, SkeletonCard } from '@/components/ui/display';

/** Shown while a page loads: a brass armillary sphere turning over the outline of the page to come. */
export default function Loading() {
  return (
    <div className="container stack stack-lg route-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="card keep-loader" aria-hidden="true">
        <span className="keep-sphere"><span /></span>
        <span className="keep-loader-text">Getting your page ready…</span>
        <span className="keep-loader-bar" />
      </div>

      <div className="card stack stack-sm" aria-hidden="true">
        <Skeleton height={24} width="32%" />
        <Skeleton height={14} width="64%" />
      </div>

      <div className="grid grid-3" aria-hidden="true">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
