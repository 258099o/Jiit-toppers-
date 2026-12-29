import { memo } from 'react';
import { gearPath, holePath } from '@/lib/ui/gear.mjs';

/**
 * A brass cogwheel, for decoration only. `hub` is the radius of the open middle
 * (out of 50); `spokes` cuts that many round windows into the plate.
 */
export const Gear = memo(function Gear({ teeth = 16, hub = 0, spokes = 0, depth = 6, className }: { teeth?: number; hub?: number; spokes?: number; depth?: number; className?: string }) {
  const root = 50 - depth;
  const windows = Array.from({ length: spokes }, (_, i) => {
    const turn = ((i + 0.5) / spokes) * Math.PI * 2;
    const middle = (root + hub) / 2;
    return holePath(Math.round((root - hub) * 0.3), Math.cos(turn) * middle, Math.sin(turn) * middle);
  }).join('');
  return (
    <svg className={className ? `gear ${className}` : 'gear'} viewBox="-51 -51 102 102" aria-hidden="true" focusable="false">
      <path fillRule="evenodd" d={gearPath(teeth, 50, root) + (hub ? holePath(hub) : '') + windows} />
      <circle className="gear-rim" r={root - 2.5} />
    </svg>
  );
});
