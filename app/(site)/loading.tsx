import { BrandCrest } from '@/components/shell/brand-crest';
import { Skeleton, SkeletonCard } from '@/components/ui/display';

/** Route transition loader: crimson-gold JT shield medallion with Study Desk skeleton. */
export default function Loading() {
  return (
    <div className="container stack stack-lg route-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="keep-loader" aria-hidden="true">
        <div className="keep-crest-wrap">
          <span className="keep-crest-ring" />
          <BrandCrest size={52} />
        </div>
        <div className="keep-loader-copy">
          <span className="keep-loader-text">Loading section…</span>
          <span className="keep-loader-bar" />
        </div>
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
