'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowRight, ExternalLink, RefreshCw, ShieldCheck, Wifi } from 'lucide-react';
import { attendanceRisk } from '@/lib/attendance/history.mjs';
import type { JiitRecord } from '@/lib/client/jiit-record';
import { usePortalSession } from '@/lib/client/portal-store';
import { syncEverything } from '@/lib/client/portal-sync';
import { useToast } from '@/components/ui/toast';

/** Distinct energetic UI palette per subject (distinct from core danger/warn/safe hues). */
const PALETTE = [
  { stroke: '#7c8cf8', glow: 'rgba(124, 140, 248, 0.55)', soft: 'rgba(124, 140, 248, 0.16)' }, // Periwinkle Blue
  { stroke: '#34d399', glow: 'rgba(52, 211, 153, 0.55)', soft: 'rgba(52, 211, 153, 0.16)' },  // Emerald Mint
  { stroke: '#facc15', glow: 'rgba(250, 204, 21, 0.52)', soft: 'rgba(250, 204, 21, 0.16)' },  // Solar Gold
  { stroke: '#fb7185', glow: 'rgba(251, 113, 133, 0.55)', soft: 'rgba(251, 113, 133, 0.16)' }, // Coral Rose
  { stroke: '#38bdf8', glow: 'rgba(56, 189, 248, 0.55)', soft: 'rgba(56, 189, 248, 0.16)' },  // Arc Cyan
  { stroke: '#c084fc', glow: 'rgba(192, 132, 252, 0.52)', soft: 'rgba(192, 132, 252, 0.16)' }, // Electric Violet
] as const;

type EnrichedSubject = {
  key: string;
  code: string;
  name: string;
  tag: string;
  held: number;
  attended: number;
  pct: number;
  canMiss: number;
  mustAttend: number | null;
  color: (typeof PALETTE)[number];
};

function inferTypeTag(name: string, code: string, fallback?: string): string {
  if (fallback) return fallback;
  const upper = `${code} ${name}`.toUpperCase();
  if (upper.includes('LAB') || upper.includes('(P)') || /\bP$/.test(code.toUpperCase())) return 'P';
  if (upper.includes('TUT') || upper.includes('(T)')) return 'T';
  return 'L';
}

type Pt = readonly [number, number];

function polygonToPath(pts: readonly Pt[]) {
  return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ') + ' Z';
}

/**
 * Samples a sub-path along a closed polygon using normalized [0..1] perimeter fractions.
 * Supports wrapping smoothly across 1.0 -> 0.0 for rotated starts.
 */
function sampleClosedPolygon(pts: readonly Pt[], startFrac: number, endFrac: number): string {
  const ring = [...pts, pts[0]];
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const dx = ring[i + 1][0] - ring[i][0];
    const dy = ring[i + 1][1] - ring[i][1];
    const len = Math.hypot(dx, dy);
    segLens.push(len);
    total += len;
  }

  const pointAt = (d: number): [number, number, number] => {
    const target = ((d % total) + total) % total;
    let acc = 0;
    for (let i = 0; i < segLens.length; i++) {
      if (target <= acc + segLens[i] || i === segLens.length - 1) {
        const t = segLens[i] > 0 ? Math.min(1, Math.max(0, (target - acc) / segLens[i])) : 0;
        const x = ring[i][0] + (ring[i + 1][0] - ring[i][0]) * t;
        const y = ring[i][1] + (ring[i + 1][1] - ring[i][1]) * t;
        return [x, y, i];
      }
      acc += segLens[i];
    }
    return [ring[0][0], ring[0][1], 0];
  };

  const sDist = Math.max(0, Math.min(1, startFrac)) * total;
  const eDist = Math.max(startFrac + 0.004, Math.min(1, endFrac)) * total;
  const [sx, sy, sIdx] = pointAt(sDist);
  const [ex, ey, eIdx] = pointAt(eDist);

  const out: string[] = [`M ${sx.toFixed(1)} ${sy.toFixed(1)}`];
  for (let i = sIdx + 1; i <= eIdx; i++) {
    const v = ring[i % pts.length];
    out.push(`L ${v[0].toFixed(1)} ${v[1].toFixed(1)}`);
  }
  out.push(`L ${ex.toFixed(1)} ${ey.toFixed(1)}`);
  return out.join(' ');
}

// 3D Chamfered Triangle Arc Reactor geometry (Mark-85 inverted triangle: wide top -> beveled corners -> flat tip)
const SHIELD_OUTER_BEVEL: readonly Pt[] = [
  [44, 18], [316, 18], [350, 54], [216, 286], [144, 286], [10, 54],
];
const SHIELD_OUTER_DEPTH: readonly Pt[] = SHIELD_OUTER_BEVEL.map(([x, y]) => [x, y + 12]);
const SHIELD_INNER_SHELL: readonly Pt[] = [
  [54, 30], [306, 30], [334, 60], [208, 274], [152, 274], [26, 60],
];
const SHIELD_CHANNEL: readonly Pt[] = [
  [68, 48], [292, 48], [314, 70], [200, 256], [160, 256], [46, 70],
];
const SHIELD_WELL: readonly Pt[] = [
  [84, 70], [276, 70], [292, 86], [192, 238], [168, 238], [68, 86],
];
const CORE_CHAMFER_TRI: readonly Pt[] = [
  [96, 86], [264, 86], [276, 98], [190, 224], [170, 224], [84, 98],
];
const CORE_INNER_GLASS: readonly Pt[] = [
  [104, 94], [256, 94], [264, 102], [187, 214], [173, 214], [96, 102],
];

/**
 * 3D Chamfered Triangle Arc Reactor (Mark-85 Titanium + Apple Liquid Glass):
 * - Extruded inverted triangle chassis with beveled metallic/glass depth
 * - Multi-color 3D subject energy segments embedded along the perimeter channel
 * - Dynamic attendance-status glowing triangular core window
 */
function ArcReactor3D({
  subjects,
  overall,
  belowCount,
  isLive,
  selectedKey,
  charging,
  onSelectSubject,
}: {
  subjects: EnrichedSubject[];
  overall: number;
  belowCount: number;
  isLive: boolean;
  selectedKey: string | null;
  charging: boolean;
  onSelectSubject: (key: string | null) => void;
}) {
  const uid = useId().replace(/:/g, '');
  const activeSub = selectedKey ? subjects.find(s => s.key === selectedKey) ?? null : null;

  const displayPct = !isLive ? null : charging ? 0 : activeSub ? activeSub.pct : overall;
  const displayTop = !isLive ? 'My JIIT' : activeSub ? `${activeSub.name} (${activeSub.tag})` : 'Overall';
  const displayPill = !isLive
    ? 'Not synced yet'
    : activeSub
      ? activeSub.pct < 75
        ? `Attend next ${activeSub.mustAttend}`
        : activeSub.canMiss === 0
          ? "Don't skip next"
          : `Can skip ${activeSub.canMiss}`
      : belowCount > 0
        ? `${belowCount} Below 75%`
        : 'All Safe ≥ 75%';

  const pillTone = !isLive
    ? 'idle'
    : activeSub
      ? activeSub.pct < 75
        ? 'bad'
        : activeSub.canMiss === 0
          ? 'warn'
          : 'good'
      : belowCount > 0
        ? 'bad'
        : 'good';

  // Map weighted subject energy bars cleanly around the closed chamfered shield channel
  const totalHeld = Math.max(1, subjects.reduce((sum, s) => sum + s.held, 0));
  const gapFrac = subjects.length > 1 ? 0.022 : 0;
  const usableFrac = 1 - gapFrac * subjects.length;

  const segments = useMemo(() => {
    return subjects.reduce<Array<{ sub: EnrichedSubject; start: number; end: number }>>((acc, sub) => {
      const start = acc.length === 0 ? gapFrac / 2 : acc[acc.length - 1].end + gapFrac;
      const span = Math.max(0.055, (sub.held / totalHeld) * usableFrac);
      acc.push({ sub, start, end: Math.min(1, start + span) });
      return acc;
    }, []);
  }, [subjects, totalHeld, gapFrac, usableFrac]);

  const corePalette =
    pillTone === 'idle'
      ? { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.5)' }
      : pillTone === 'good'
        ? { color: '#22c55e', glow: 'rgba(34, 197, 94, 0.65)' }
        : pillTone === 'warn'
          ? { color: '#f59e0b', glow: 'rgba(245, 158, 11, 0.65)' }
          : { color: '#ef4444', glow: 'rgba(239, 68, 68, 0.65)' };

  const coreColor = corePalette.color;
  const coreGlow = corePalette.glow;

  return (
    <div className="reactor3d-stage">
      <div className="reactor3d-ambient-floor" style={{ '--core-glow': coreGlow } as CSSProperties} aria-hidden="true" />
      <div className="reactor3d-3d-body">
        <svg
          viewBox="0 0 360 310"
          className={`reactor3d-svg${charging ? ' is-charging' : ''}`}
          role="img"
          aria-label={isLive ? `3D Chamfered Arc Reactor: ${displayTop} ${displayPct?.toFixed(1)}%` : '3D Chamfered Arc Reactor standby: connect My JIIT portal'}
        >
        <defs>
          <radialGradient id={`chamber-${uid}`} cx="50%" cy="38%" r="65%">
            <stop offset="0%" className="reactor3d-stop-center" />
            <stop offset="65%" className="reactor3d-stop-mid" />
            <stop offset="100%" className="reactor3d-stop-edge" />
          </radialGradient>
          <radialGradient id={`plasma-${uid}`} cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor={coreColor} stopOpacity="0.34" />
            <stop offset="65%" stopColor={coreColor} stopOpacity="0.1" />
            <stop offset="100%" stopColor={coreColor} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`tricore-${uid}`} cx="50%" cy="42%" r="62%">
            <stop offset="0%" stopColor={coreColor} stopOpacity="0.3" />
            <stop offset="70%" stopColor={coreColor} stopOpacity="0.14" />
            <stop offset="100%" stopColor={coreColor} stopOpacity="0.04" />
          </radialGradient>
          <linearGradient id={`metal-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" className="reactor3d-rim-top" />
            <stop offset="50%" className="reactor3d-rim-mid" />
            <stop offset="100%" className="reactor3d-rim-bot" />
          </linearGradient>
          <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
            <stop offset="40%" stopColor="#ffffff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <filter id={`glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* 1. Physical 3D Extruded Depth Base Plate (gives true 3D thickness) */}
        <path
          d={polygonToPath(SHIELD_OUTER_DEPTH)}
          className="reactor3d-shield-depth"
          strokeLinejoin="round"
        />

        {/* 2. Outer Sculpted 3D Brushed Glass Shield Housing */}
        <path
          d={polygonToPath(SHIELD_OUTER_BEVEL)}
          fill={`url(#metal-${uid})`}
          className="reactor3d-bezel-stroke"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Specular Apple glass catchlight across the top bevel */}
        <path
          d={polygonToPath(SHIELD_OUTER_BEVEL)}
          fill={`url(#sheen-${uid})`}
          stroke="rgba(255,255,255,0.68)"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* 3. Recessed Inner Shield Well */}
        <path
          d={polygonToPath(SHIELD_INNER_SHELL)}
          fill={`url(#chamber-${uid})`}
          className="reactor3d-chamber-stroke"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d={polygonToPath(SHIELD_INNER_SHELL)} fill={`url(#plasma-${uid})`} />

        {/* 4. Dark/Frosted Recessed Channel Groove (mirrors the sketch's channel track) */}
        <path
          d={polygonToPath(SHIELD_CHANNEL)}
          fill="none"
          className="reactor3d-arc-track"
          strokeWidth="18"
          strokeLinejoin="round"
        />

        {/* 5. 3D Multi-Color Subject Energy Bars (or sleek Mark-85 standby bars before sync) */}
        {segments.length === 0
          ? [0, 1, 2, 3, 4, 5].map(idx => {
              const start = idx / 6 + 0.015;
              const end = (idx + 1) / 6 - 0.015;
              const standbyPath = sampleClosedPolygon(SHIELD_CHANNEL, start, end);
              return (
                <g key={`idle-${idx}`}>
                  <path
                    d={standbyPath}
                    fill="none"
                    stroke="#38bdf8"
                    strokeOpacity="0.34"
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={standbyPath}
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })
          : segments.map(({ sub, start, end }) => {
          const isSelected = selectedKey === sub.key;
          const isDimmed = selectedKey !== null && !isSelected;
          const filledEnd = charging
            ? start + 0.012
            : start + (end - start) * (Math.max(15, sub.pct) / 100);

          const fullSegPath = sampleClosedPolygon(SHIELD_CHANNEL, start, end);
          const litSegPath = sampleClosedPolygon(SHIELD_CHANNEL, start, filledEnd);

          return (
            <g
              key={sub.key}
              className="reactor3d-seg-group"
              style={{ opacity: isDimmed ? 0.34 : 1 }}
              onMouseEnter={() => onSelectSubject(sub.key)}
              onMouseLeave={() => onSelectSubject(null)}
              onClick={() => onSelectSubject(isSelected ? null : sub.key)}
            >
              {/* Recessed unlit track portion */}
              <path
                d={fullSegPath}
                fill="none"
                stroke={sub.color.stroke}
                strokeOpacity="0.3"
                strokeWidth={isSelected ? 19 : 15}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* 3D illuminated energy tube */}
              <path
                d={litSegPath}
                fill="none"
                stroke={sub.color.stroke}
                strokeWidth={isSelected ? 20 : 15}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={isSelected ? `url(#glow-${uid})` : undefined}
                className="reactor3d-seg-fill"
              />
              {/* Crisp 3D glass top specular ridge */}
              <path
                d={litSegPath}
                fill="none"
                stroke="rgba(255,255,255,0.52)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {/* 6. Inner Sculpted Rim separating energy channel from core reactor */}
        <path
          d={polygonToPath(SHIELD_WELL)}
          className="reactor3d-tri-frame"
          stroke={coreColor}
          strokeOpacity="0.4"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />

        {/* 7. Center 3D Chamfered Core Triangle Window (from sketch, attendance-status colored) */}
        <path
          d={polygonToPath(CORE_CHAMFER_TRI)}
          className="reactor3d-tri-glass"
          stroke={coreColor}
          strokeWidth="3"
          strokeLinejoin="round"
          style={{ filter: `drop-shadow(0 0 8px ${coreGlow})` }}
        />
        <path
          d={polygonToPath(CORE_INNER_GLASS)}
          fill={`url(#tricore-${uid})`}
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="1"
          strokeLinejoin="round"
        />

          {/* 4 sculpted corner capacitor pins along the beveled shield */}
          {[
            [60, 42],
            [300, 42],
            [156, 246],
            [204, 246],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r="5.2" className="reactor3d-node-bg" stroke={coreColor} strokeWidth="2" />
              <circle cx={cx} cy={cy} r="2.1" fill={coreColor} />
            </g>
          ))}
        </svg>

        {/* Crisp HTML overlay floating in front inside the chamfered shield glass */}
        <div
          className="reactor3d-center-readout"
          onClick={() => selectedKey && onSelectSubject(null)}
          title={selectedKey ? 'Click to return to overall attendance' : undefined}
        >
          <span className="reactor3d-kicker">{displayTop}</span>
          <strong className="reactor3d-pct">{displayPct === null ? '—' : `${displayPct.toFixed(1)}%`}</strong>
          <span className={`reactor3d-pill is-${pillTone}`}>{displayPill}</span>
        </div>
      </div>
    </div>
  );
}

function SubjectTile({
  sub,
  selected,
  onHover,
  onToggle,
}: {
  sub: EnrichedSubject;
  selected: boolean;
  onHover: (key: string | null) => void;
  onToggle: (key: string) => void;
}) {
  const status =
    sub.pct < 75
      ? { text: 'Below 75%', cls: 'is-bad' }
      : sub.canMiss === 0
        ? { text: 'Warning', cls: 'is-warn' }
        : { text: 'Safe', cls: 'is-good' };

  return (
    <button
      type="button"
      className={`reactor3d-tile${selected ? ' is-selected' : ''}`}
      onMouseEnter={() => onHover(sub.key)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onToggle(sub.key)}
      aria-pressed={selected}
      style={{ '--tile-accent': sub.color.stroke, '--tile-soft': sub.color.soft } as CSSProperties}
    >
      <div className="reactor3d-tile-top">
        <span className="reactor3d-tile-title">
          <span className="reactor3d-dot" style={{ background: sub.color.stroke }} aria-hidden="true" />
          <strong className="truncate">{sub.name}</strong>
          <span className="reactor3d-type">{sub.tag}</span>
        </span>
        <span className={`reactor3d-badge ${status.cls}`}>{status.text}</span>
      </div>

      <div className="reactor3d-tile-mid">
        <strong className="reactor3d-tile-pct">{sub.pct.toFixed(1)}%</strong>
        <span className="reactor3d-tile-ratio">{sub.attended}/{sub.held}</span>
      </div>

      <span className="reactor3d-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, sub.pct)}%`, background: sub.color.stroke }} />
      </span>

      <span className="reactor3d-tile-hint">
        {sub.pct < 75
          ? `Attend next ${sub.mustAttend}`
          : sub.canMiss === 0
            ? 'Attend next class'
            : `Can skip ${sub.canMiss}`}
      </span>
    </button>
  );
}

export function ArcReactorAttendance({ record }: { record: JiitRecord | null }) {
  const cardRef = useRef<HTMLElement>(null);
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [charging, setCharging] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const session = usePortalSession();
  const toast = useToast();

  useEffect(() => {
    let rafId = 0;
    const updateScrollLift = () => {
      rafId = 0;
      const el = cardRef.current;
      if (!el) return;
      const progress = Math.min(1, Math.max(0, window.scrollY / 240));
      el.style.setProperty('--scroll-y', `${(-progress * 8).toFixed(1)}px`);
      el.style.setProperty('--scroll-scale', (1 + progress * 0.035).toFixed(4));
      el.style.setProperty('--scroll-tilt', `${(progress * 3.5).toFixed(2)}deg`);
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollLift);
    };
    updateScrollLift();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const dx = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)));
    const dy = Math.max(-1, Math.min(1, (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)));
    el.style.setProperty('--rx', `${(-dy * 10).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(dx * 11).toFixed(2)}deg`);
    el.style.setProperty('--hover-y', '-8px');
    el.style.setProperty('--hover-scale', '1.045');
    el.style.setProperty('--drop-x', `${(-dx * 14).toFixed(1)}px`);
    el.style.setProperty('--drop-y', `${(26 - dy * 8).toFixed(1)}px`);
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--hover-y', '0px');
    el.style.setProperty('--hover-scale', '1');
    el.style.setProperty('--drop-x', '0px');
    el.style.setProperty('--drop-y', '18px');
  };

  const selectedKey = hoveredKey ?? pinnedKey;
  const togglePin = (key: string | null) =>
    setPinnedKey(prev => (key === null ? null : prev === key ? null : key));

  const liveSubjects = useMemo(
    () => (record?.attendance?.subjects ?? []).filter(s => (s.held ?? 0) > 0 && s.attended !== null),
    [record],
  );

  const isLive = liveSubjects.length > 0;

  const enriched = useMemo<EnrichedSubject[]>(() => {
    if (!liveSubjects.length) return [];
    const risk = attendanceRisk(
      liveSubjects.map(s => ({
        key: s.subjectId || s.code || s.name,
        code: s.code,
        name: s.name,
        tag: inferTypeTag(s.name, s.code),
        held: s.held ?? 0,
        attended: s.attended ?? 0,
      })),
      75,
    );
    const merged = [...risk.below, ...risk.atRisk, ...risk.safe];
    return merged.map((row, idx) => ({
      key: String(row.key),
      code: String(row.code ?? ''),
      name: String(row.name),
      tag: String(row.tag ?? 'L'),
      held: row.held,
      attended: row.attended,
      pct: row.pct,
      canMiss: row.canMiss,
      mustAttend: row.mustAttend,
      color: PALETTE[idx % PALETTE.length],
    }));
  }, [liveSubjects]);

  const held = enriched.reduce((sum, s) => sum + s.held, 0);
  const attended = enriched.reduce((sum, s) => sum + s.attended, 0);
  const overall = held > 0 ? (attended / held) * 100 : 0;
  const belowCount = enriched.filter(s => s.pct < 75).length;

  // Split subjects evenly into left and right flanking columns on desktop
  const leftSubjects = enriched.filter((_, i) => i % 2 === 0);
  const rightSubjects = enriched.filter((_, i) => i % 2 === 1);

  function triggerFetchPulse() {
    setCharging(true);
    window.setTimeout(() => setCharging(false), 380);
  }

  const refresh = async () => {
    if (!session || syncing) return;
    setSyncing(true);
    try {
      const outcome = await syncEverything(session);
      if (outcome.expired) toast.error('Your JIIT session has ended', 'Connect My JIIT again to refresh.');
      else if (outcome.synced.includes('attendance')) toast.success('Attendance is up to date');
      else toast.error('JIIT’s portal did not answer', 'Your last saved attendance is still here.');
    } catch {
      toast.error('JIIT’s portal did not answer', 'Your last saved attendance is still here.');
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    const onSynced = () => triggerFetchPulse();
    window.addEventListener('jiit-toppers:portal-changed', onSynced);
    return () => window.removeEventListener('jiit-toppers:portal-changed', onSynced);
  }, []);

  return (
    <section
      ref={cardRef}
      className="reactor3d-card"
      aria-labelledby="tb-reactor-title"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <header className="reactor3d-header">
        <div>
          <h2 id="tb-reactor-title" className="reactor3d-title">
            Subject attendance
          </h2>
          <p className="reactor3d-sub">
            {isLive ? (
              <>
                <Wifi size={13} aria-hidden="true" /> {enriched.length} subjects from JIIT · hover or tap to highlight on the Arc Reactor
              </>
            ) : (
              <>
                <ShieldCheck size={13} aria-hidden="true" /> Your subjects show here once My JIIT is connected
              </>
            )}
          </p>
        </div>

        <div className="reactor3d-header-actions">
          {session && (
            <button type="button" className="reactor3d-action-btn" onClick={() => void refresh()} disabled={syncing} title="Refresh from JIIT" aria-label="Refresh attendance from JIIT">
              <RefreshCw size={15} className={syncing ? 'is-spinning' : undefined} aria-hidden="true" />
            </button>
          )}
          <Link href="/portal" className="reactor3d-action-btn is-primary" aria-label="Open full My JIIT portal attendance">
            <ExternalLink size={15} aria-hidden="true" />
          </Link>
        </div>
      </header>

      {isLive ? (
        <>
          {/* Desktop: Left Subjects | Centered 3D Arc Reactor | Right Subjects */}
          <div className="reactor3d-hud">
            <div className="reactor3d-side reactor3d-left">
              {leftSubjects.map(sub => (
                <SubjectTile
                  key={sub.key}
                  sub={sub}
                  selected={selectedKey === sub.key}
                  onHover={setHoveredKey}
                  onToggle={togglePin}
                />
              ))}
            </div>

            <div className="reactor3d-core-wrap">
              <ArcReactor3D
                subjects={enriched}
                overall={overall}
                belowCount={belowCount}
                isLive={isLive}
                selectedKey={selectedKey}
                charging={charging}
                onSelectSubject={togglePin}
              />
            </div>

            <div className="reactor3d-side reactor3d-right">
              {rightSubjects.map(sub => (
                <SubjectTile
                  key={sub.key}
                  sub={sub}
                  selected={selectedKey === sub.key}
                  onHover={setHoveredKey}
                  onToggle={togglePin}
                />
              ))}
            </div>
          </div>

          {/* Mobile (< 900px): compact 2-column subject cards grid cleanly below the reactor */}
          <div className="reactor3d-mobile-grid">
            {enriched.map(sub => (
              <SubjectTile
                key={sub.key}
                sub={sub}
                selected={selectedKey === sub.key}
                onHover={setHoveredKey}
                onToggle={togglePin}
              />
            ))}
          </div>

          <footer className="reactor3d-foot">
            <span className="reactor3d-foot-meta">
              Safe threshold: <strong>75.0%</strong> · Total: <strong>{attended}/{held}</strong> classes
            </span>
            <Link href="/portal" className="reactor3d-foot-link">
              Full Portal Attendance <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </footer>
        </>
      ) : (
        <div className="reactor3d-standby">
          <div className="reactor3d-core-wrap">
            <ArcReactor3D
              subjects={enriched}
              overall={overall}
              belowCount={belowCount}
              isLive={false}
              selectedKey={null}
              charging={charging}
              onSelectSubject={togglePin}
            />
          </div>
          <div className="reactor3d-standby-copy">
            <strong>See where you stand in every subject</strong>
            <p>Sign in on JIIT’s own portal with your college Google account. Your percentage, and how many classes you can miss, then show here.</p>
            <Link href="/portal" className="btn btn-brand">
              Connect My JIIT <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
