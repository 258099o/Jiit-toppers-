import { Skeleton, SkeletonCard } from '@/components/ui/display';

/** Shown while a page loads: the lantern-lit stone castle gate opening onto the fort at dawn. */
export default function Loading() {
  return (
    <div className="container stack stack-lg route-loading" role="status" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="card keep-loader" aria-hidden="true">
        <span className="keep-gate">
          <span className="keep-gate-dawn" />
          <span className="keep-gate-stage">
            <span className="keep-gate-door is-left" />
            <span className="keep-gate-door is-right" />
            <span className="keep-gate-wall" />
          </span>
        </span>
        <span className="keep-loader-text">Opening the gate…</span>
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
