'use client';

import { motion } from 'motion/react';
import { useId, useState } from 'react';

type Point = { label: string; value: number | null };

/**
 * Lightweight SVG line chart (no charting dependency). Draws in when visible,
 * exposes a data table for screen readers and shows focus/hover tooltips.
 */
export function LineChart({
  data,
  min = 0,
  max = 10,
  target,
  targetLabel,
  height = 220,
  valueFormat = (value: number) => value.toFixed(2),
  label,
}: {
  data: Point[];
  min?: number;
  max?: number;
  target?: number | null;
  targetLabel?: string;
  height?: number;
  valueFormat?: (value: number) => string;
  label: string;
}) {
  const gradientId = useId().replace(/:/g, '');
  const [active, setActive] = useState<number | null>(null);
  const width = 640;
  const pad = { top: 18, right: 18, bottom: 36, left: 34 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const valid = data.filter((point): point is { label: string; value: number } => point.value !== null);
  const x = (index: number) => pad.left + (data.length <= 1 ? innerW / 2 : (index / (data.length - 1)) * innerW);
  const y = (value: number) => pad.top + innerH - ((value - min) / (max - min || 1)) * innerH;
  const coords = data.map((point, index) => (point.value === null ? null : { x: x(index), y: y(point.value), point: { label: point.label, value: point.value }, index }));
  const drawn = coords.filter((coord): coord is NonNullable<typeof coord> => coord !== null);
  const path = drawn.map((coord, index) => `${index === 0 ? 'M' : 'L'}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`).join(' ');
  const area = drawn.length > 1 ? `${path} L${drawn[drawn.length - 1].x.toFixed(1)},${pad.top + innerH} L${drawn[0].x.toFixed(1)},${pad.top + innerH} Z` : '';
  const ticks = [min, min + (max - min) / 2, max];

  return (
    <figure className="chart chart-line-graph" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <defs>
          <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3a62a8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#3a62a8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map(tick => (
          <g key={tick}>
            <line className="chart-grid" x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} />
            <text className="chart-label" x={pad.left - 8} y={y(tick) + 4} textAnchor="end">{tick.toFixed(tick % 1 ? 1 : 0)}</text>
          </g>
        ))}
        {typeof target === 'number' && target >= min && target <= max && (
          <g>
            <line className="chart-target" x1={pad.left} x2={width - pad.right} y1={y(target)} y2={y(target)} />
            {targetLabel && <text className="chart-label" x={width - pad.right} y={y(target) - 6} textAnchor="end">{targetLabel}</text>}
          </g>
        )}
        {area && (
          <motion.path d={area} fill={`url(#area-${gradientId})`} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.3 }} />
        )}
        {drawn.length > 1 && (
          <motion.path className="chart-line" d={path} initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }} />
        )}
        {data.map((point, index) => (
          <text key={`${point.label}-${index}`} className="chart-label" x={x(index)} y={height - 5} textAnchor={data.length > 1 && index === data.length - 1 ? 'end' : 'middle'} dx={data.length > 1 && index === data.length - 1 ? 12 : 0}>{point.label}</text>
        ))}
        {drawn.map(coord => (
          <g key={coord.index}>
            <circle
              className="chart-dot"
              cx={coord.x}
              cy={coord.y}
              r={active === coord.index ? 6.5 : 4.5}
              tabIndex={0}
              onMouseEnter={() => setActive(coord.index)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(coord.index)}
              onBlur={() => setActive(null)}
              style={{ transition: 'r 160ms ease', cursor: 'default' }}
            >
              <title>{`${coord.point.label}: ${valueFormat(coord.point.value)}`}</title>
            </circle>
            {active === coord.index && (
              <text className="chart-value" x={coord.x} y={coord.y - 12} textAnchor="middle">{valueFormat(coord.point.value)}</text>
            )}
          </g>
        ))}
      </svg>
      {valid.length === 0 && <figcaption className="muted small">No values to chart yet.</figcaption>}
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map((point, index) => <tr key={index}><th scope="row">{point.label}</th><td>{point.value === null ? 'No value' : valueFormat(point.value)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Vertical bar chart with optional target line and warm-tone highlighting below target. */
export function BarChart({
  data,
  max = 100,
  target,
  height = 220,
  valueFormat = (value: number) => `${value.toFixed(0)}%`,
  label,
}: {
  data: { label: string; value: number }[];
  max?: number;
  target?: number;
  height?: number;
  valueFormat?: (value: number) => string;
  label: string;
}) {
  const width = 640;
  const pad = { top: 22, right: 12, bottom: 30, left: 12 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const slot = innerW / Math.max(1, data.length);
  const barW = Math.min(46, slot * 0.6);
  const y = (value: number) => pad.top + innerH - (Math.max(0, Math.min(max, value)) / max) * innerH;

  return (
    <figure className="chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        <line className="chart-axis" x1={pad.left} x2={width - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} />
        {typeof target === 'number' && <line className="chart-target" x1={pad.left} x2={width - pad.right} y1={y(target)} y2={y(target)} />}
        {data.map((bar, index) => {
          const cx = pad.left + slot * index + slot / 2;
          const top = y(bar.value);
          const below = typeof target === 'number' && bar.value < target;
          return (
            <g key={`${bar.label}-${index}`}>
              <motion.rect
                className={`chart-bar${below ? ' is-warm' : ''}`}
                x={cx - barW / 2}
                width={barW}
                rx={7}
                initial={{ y: pad.top + innerH, height: 0 }}
                whileInView={{ y: top, height: pad.top + innerH - top }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
              >
                <title>{`${bar.label}: ${valueFormat(bar.value)}`}</title>
              </motion.rect>
              <text className="chart-value" x={cx} y={top - 6} textAnchor="middle">{valueFormat(bar.value)}</text>
              <text className="chart-label" x={cx} y={height - 8} textAnchor="middle">{bar.label.length > 9 ? `${bar.label.slice(0, 8)}…` : bar.label}</text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>{data.map((bar, index) => <tr key={index}><th scope="row">{bar.label}</th><td>{valueFormat(bar.value)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
