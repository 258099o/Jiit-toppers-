import { Skeleton, SkeletonCard } from '@/components/ui/display';

export default function Loading() {
  return (
    <div className="container" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="page-head stack stack-sm" aria-hidden="true">
        <Skeleton height={12} width={120} />
        <Skeleton height={40} width="55%" />
        <Skeleton height={14} width="70%" />
      </div>
      <div className="grid grid-3" aria-hidden="true">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
