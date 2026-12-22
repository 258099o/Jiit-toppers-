/** A tiny line of attendance over time, with the target as a dashed line. */
export function Sparkline({ points, target, label }: { points: number[]; target: number; label: string }) {
  if (points.length < 2) return null;
  const w = 120;
  const h = 32;
  const lo = Math.min(target, ...points) - 3;
  const hi = Math.max(target, ...points) + 3;
  const y = (v: number) => h - ((v - lo) / (hi - lo)) * h;
  const x = (i: number) => (i / (points.length - 1)) * w;
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];
  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={label}>
      <line x1="0" x2={w} y1={y(target)} y2={y(target)} className="sparkline-target" />
      <path d={d} className={`sparkline-line${last < target ? ' is-low' : ''}`} />
      <circle cx={x(points.length - 1)} cy={y(last)} r="2.6" className={`sparkline-dot${last < target ? ' is-low' : ''}`} />
    </svg>
  );
}
