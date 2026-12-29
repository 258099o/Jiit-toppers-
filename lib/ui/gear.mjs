/**
 * Outline of a toothed wheel centred on 0,0, as an SVG path. One tooth points
 * along the positive x axis, so two wheels of the same pitch mesh when one is
 * turned by half a tooth.
 */
export function gearPath(teeth, outer, root) {
  const step = (Math.PI * 2) / teeth;
  const at = (radius, turn) => `${(Math.cos(turn) * radius).toFixed(2)} ${(Math.sin(turn) * radius).toFixed(2)}`;
  const points = [];
  for (let i = 0; i < teeth; i += 1) {
    const mid = i * step;
    // Wide at the foot and narrower at the tip, so the wheel can roll out of its neighbour.
    points.push(at(root, mid - step * 0.3), at(outer, mid - step * 0.15), at(outer, mid + step * 0.15), at(root, mid + step * 0.3));
  }
  return `M${points.join('L')}Z`;
}

/** A round hole, wound so that `fill-rule: evenodd` cuts it out of the wheel. */
export function holePath(radius, x = 0, y = 0) {
  return `M${(x - radius).toFixed(2)} ${y.toFixed(2)}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0Z`;
}

/** Degrees a wheel turns when it rolls a distance along a straight rail. */
export function rollDegrees(distance, pitchRadius) {
  return (distance / pitchRadius) * (180 / Math.PI);
}

/** One step of a damped spring towards 0. Long gaps are cut short, so a slow frame cannot throw it. */
export function springStep(offset, speed, seconds, stiffness, damping) {
  const dt = Math.min(seconds, 1 / 30);
  const nextSpeed = speed + (-stiffness * offset - damping * speed) * dt;
  return { offset: offset + nextSpeed * dt, speed: nextSpeed };
}
