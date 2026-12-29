import { BrandCrest } from '@/components/shell/brand-crest';
import { Skeleton, SkeletonCard } from '@/components/ui/display';
import { Gear } from '@/components/ui/gear';

/** Shown while a page loads: the crest in a brass wheel that ticks round with a smaller one, over the outline of the page to come. */
export default function Loading() {
  return (
    <div className="container stack stack-lg route-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="card keep-loader" aria-hidden="true">
        <span className="keep-loader-works">
          <span className="keep-wheel"><Gear teeth={24} depth={4} hub={36} /></span>
          <span className="keep-pinion"><Gear teeth={12} depth={7} hub={12} /></span>
          <BrandCrest size={46} />
        </span>
        <span className="keep-loader-text">Opening the gates…</span>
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
