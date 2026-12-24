import type { ReactNode } from 'react';

/**
 * The parts of the fort. Each section of the site lives in one of them.
 * Plain SVG, so server and client components can both draw them. Every
 * piece stands on its base line at (0, 0) and rises upward (negative y).
 */

export type LandmarkKey =
  | 'portal'
  | 'timetable'
  | 'mess'
  | 'academics'
  | 'vault'
  | 'exams'
  | 'careers'
  | 'campus'
  | 'community'
  | 'hackathons'
  | 'dashboard'
  | 'account';

/** Pointed arch opening, top-left at (x, y). */
function arch(x: number, y: number, w: number, h: number) {
  const r = w / 2;
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y - r * 0.35}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}

/** Crenellations along a wall top from x to x + w, rising from y. */
function merlons(x: number, y: number, w: number, size = 6) {
  const step = size * 1.7;
  const count = Math.max(1, Math.floor(w / step));
  const gap = (w - count * size) / Math.max(1, count - 1);
  let d = '';
  for (let i = 0; i < count; i += 1) {
    const left = x + i * (size + gap);
    d += `M${left} ${y}V${y - size}H${left + size}V${y}Z`;
  }
  return d;
}

/** Small domed pavilion standing at (x, y). */
function Chhatri({ x, y, s = 1, glow = false }: { x: number; y: number; s?: number; glow?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-13" y="-4" width="26" height="4" className="fp-stone-2" />
      <rect x="-11" y="-19" width="4" height="15" className="fp-light" />
      <rect x="7" y="-19" width="4" height="15" className="fp-light" />
      {glow && <path d={arch(-6, -18, 12, 14)} className="fp-window" />}
      <rect x="-15" y="-23" width="30" height="4" className="fp-stone-2" />
      <path d="M-12 -23a12 11 0 0 1 24 0Z" className="fp-light" />
      <path d="M0 -34V-40" className="fp-line" />
      <circle cx="0" cy="-41" r="1.8" className="fp-brass" />
    </g>
  );
}

function Flag({ x, y, blue = false }: { x: number; y: number; blue?: boolean }) {
  return (
    <g>
      <path d={`M${x} ${y}V${y - 24}`} className="fp-line" />
      <path d={`M${x} ${y - 24}L${x + 16} ${y - 20}L${x} ${y - 15}Z`} className={blue ? 'fp-flag fp-flag-blue' : 'fp-flag'} />
    </g>
  );
}

export const LANDMARKS: Record<LandmarkKey, { label: string; place: string; href: string; art: ReactNode }> = {
  portal: {
    label: 'My JIIT',
    place: 'The main gate',
    href: '/portal',
    art: (
      <g>
        <rect x="-50" y="-74" width="24" height="74" className="fp-stone" />
        <rect x="26" y="-74" width="24" height="74" className="fp-stone" />
        <path d={merlons(-52, -74, 28)} className="fp-stone" />
        <path d={merlons(24, -74, 28)} className="fp-stone" />
        <rect x="-26" y="-58" width="52" height="58" className="fp-stone-2" />
        <path d={merlons(-26, -58, 52)} className="fp-stone-2" />
        <path d={arch(-15, -44, 30, 44)} className="fp-indigo" />
        <path d="M0 -40V0" className="fp-line" />
        {[-9, 9].map(x => [-30, -20, -10].map(y => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" className="fp-brass" />))}
        <path d={arch(-44, -60, 12, 16)} className="fp-window" />
        <path d={arch(32, -60, 12, 16)} className="fp-window" />
        <Flag x={-38} y={-80} />
        <Flag x={38} y={-80} blue />
      </g>
    ),
  },
  timetable: {
    label: 'Timetable',
    place: 'The sundial court',
    href: '/timetable',
    art: (
      <g>
        <rect x="-52" y="-6" width="104" height="6" className="fp-stone-2" />
        <path d="M-46 -6A34 34 0 0 1 -12 -40V-6Z" className="fp-light" />
        <path d="M46 -6A34 34 0 0 0 12 -40V-6Z" className="fp-light" />
        <path d="M-12 -6L12 -6L12 -82Z" className="fp-stone" />
        <path d="M-6 -6V-24M0 -6V-44M6 -6V-63" className="fp-line" />
        {[-40, -34, -28, -22].map((x, i) => <path key={x} d={`M${x} -6L${x + 2} ${-12 - i * 5}`} className="fp-line" />)}
        {[40, 34, 28, 22].map((x, i) => <path key={x} d={`M${x} -6L${x - 2} ${-12 - i * 5}`} className="fp-line" />)}
        <circle cx="12" cy="-86" r="3" className="fp-brass" />
      </g>
    ),
  },
  mess: {
    label: 'Mess menu',
    place: 'The royal kitchen',
    href: '/mess',
    art: (
      <g>
        <rect x="-40" y="-44" width="58" height="44" className="fp-stone" />
        <path d={merlons(-40, -44, 58)} className="fp-stone" />
        <rect x="6" y="-74" width="10" height="30" className="fp-stone-2" />
        <g className="fp-smoke">
          <circle cx="11" cy="-82" r="4" className="fp-light" />
          <circle cx="15" cy="-92" r="5" className="fp-light" />
          <circle cx="9" cy="-103" r="6" className="fp-light" />
        </g>
        <path d={arch(-30, -32, 18, 32)} className="fp-window" />
        <path d={arch(-4, -30, 12, 14)} className="fp-window" />
        <path d="M24 -4h28" className="fp-line" />
        <path d="M28 -10c-2-12 26-12 24 0c0 5-24 5-24 0Z" className="fp-brass" />
        <path d="M29 -15h22" className="fp-line" />
        <path d="M34 -2c0-6 4-8 6-12c2 4 6 6 6 12Z" className="fp-flame" />
      </g>
    ),
  },
  academics: {
    label: 'Academics',
    place: 'The records hall',
    href: '/academics',
    art: (
      <g>
        <rect x="-52" y="-48" width="104" height="48" className="fp-stone" />
        <rect x="-56" y="-53" width="112" height="5" className="fp-stone-2" />
        <path d={merlons(-56, -53, 112)} className="fp-stone-2" />
        {[-40, -14, 12, 38].map(x => <path key={x} d={arch(x - 1, -40, 15, 30)} className="fp-window" />)}
        <rect x="-60" y="-4" width="120" height="4" className="fp-stone-2" />
        <Chhatri x={0} y={-59} s={1.1} />
        <Chhatri x={-44} y={-59} s={0.7} />
        <Chhatri x={44} y={-59} s={0.7} />
      </g>
    ),
  },
  vault: {
    label: 'Study Vault',
    place: 'The library tower',
    href: '/vault',
    art: (
      <g>
        <path d="M-22 0L-19 -92H19L22 0Z" className="fp-stone" />
        <rect x="-24" y="-98" width="48" height="6" className="fp-stone-2" />
        <path d={arch(-7, -84, 14, 20)} className="fp-window" />
        <path d={arch(-7, -56, 14, 20)} className="fp-window" />
        <path d={arch(-9, -26, 18, 26)} className="fp-indigo" />
        <path d="M-19 -64H19M-20 -36H20" className="fp-line" />
        <Chhatri x={0} y={-98} s={1.15} />
        <Flag x={0} y={-146} blue />
      </g>
    ),
  },
  exams: {
    label: 'Exams',
    place: 'The watchtower',
    href: '/exams',
    art: (
      <g>
        <path d="M-20 0L-15 -108H15L20 0Z" className="fp-stone" />
        <rect x="-26" y="-116" width="52" height="8" className="fp-stone-2" />
        <path d={merlons(-26, -116, 52, 7)} className="fp-stone-2" />
        <rect x="-30" y="-82" width="60" height="5" className="fp-stone-2" />
        <path d="M-30 -77h60l-6 8h-48Z" className="fp-light" />
        <path d={arch(-6, -104, 12, 18)} className="fp-window" />
        <path d={arch(-6, -60, 12, 18)} className="fp-window" />
        <path d={arch(-6, -30, 12, 18)} className="fp-window" />
        <path d="M24 -120V-132" className="fp-line" />
        <path d="M20 -132c0-7 4-9 4-15c3 5 6 8 6 15Z" className="fp-flame" />
        <Flag x={-14} y={-124} />
      </g>
    ),
  },
  careers: {
    label: 'Careers',
    place: 'The armoury',
    href: '/careers',
    art: (
      <g>
        <rect x="-46" y="-50" width="92" height="50" className="fp-stone-2" />
        <path d={merlons(-46, -50, 92)} className="fp-stone-2" />
        <path d={arch(-11, -32, 22, 32)} className="fp-indigo" />
        <path d="M-34 -8L-14 -44M34 -8L14 -44" className="fp-line" />
        <path d="M-14 -44l-4 -6l7 1ZM14 -44l4 -6l-7 1Z" className="fp-brass" />
        <circle cx="0" cy="-42" r="9" className="fp-brass" />
        <circle cx="0" cy="-42" r="3.4" className="fp-indigo" />
        <path d={arch(-38, -40, 10, 14)} className="fp-window" />
        <path d={arch(28, -40, 10, 14)} className="fp-window" />
      </g>
    ),
  },
  campus: {
    label: 'Campus',
    place: 'The bazaar',
    href: '/campus',
    art: (
      <g>
        {[-40, 0, 40].map((x, i) => (
          <g key={x}>
            <rect x={x - 17} y="-28" width="34" height="28" className="fp-light" />
            <path d={`M${x - 21} -28L${x - 14} -44H${x + 14}L${x + 21} -28Z`} className={i % 2 ? 'fp-brass' : 'fp-blue'} />
            <path d={`M${x - 21} -28q5 6 10 0q5 6 10 0q5 6 10 0q5 6 11 0`} className="fp-line" />
            <rect x={x - 12} y="-16" width="24" height="5" className="fp-stone-2" />
            <circle cx={x - 6} cy="-19" r="3" className={i % 2 ? 'fp-blue' : 'fp-brass'} />
            <circle cx={x + 5} cy="-19" r="3" className="fp-green" />
          </g>
        ))}
      </g>
    ),
  },
  community: {
    label: 'Community',
    place: 'The courtyard',
    href: '/community',
    art: (
      <g>
        <path d="M-54 0V-14H54V0Z" className="fp-stone-2" />
        <path d={merlons(-54, -14, 108, 5)} className="fp-stone-2" />
        <rect x="-20" y="-22" width="40" height="8" className="fp-light" />
        <path d="M-14 -22q14 -10 28 0" className="fp-blue-2" />
        <path d="M0 -24V-36" className="fp-line" />
        <circle cx="0" cy="-38" r="3" className="fp-blue-2" />
        <path d="M-38 -14V-40" className="fp-line" />
        <circle cx="-38" cy="-54" r="16" className="fp-green" />
        <circle cx="-28" cy="-46" r="11" className="fp-green" />
        <Chhatri x={38} y={-14} s={0.95} glow />
      </g>
    ),
  },
  hackathons: {
    label: 'Hackathons',
    place: 'The arena',
    href: '/campus?tab=hackathons',
    art: (
      <g>
        <ellipse cx="0" cy="-8" rx="52" ry="12" className="fp-stone-2" />
        <ellipse cx="0" cy="-10" rx="38" ry="7" className="fp-light" />
        {[-46, -16, 16, 46].map((x, i) => (
          <g key={x}>
            <path d={`M${x} -8V-58`} className="fp-line" />
            <path d={`M${x} -58L${x + 16} -54L${x} -48Z`} className={i % 2 ? 'fp-flag fp-flag-blue' : 'fp-flag'} />
          </g>
        ))}
        <path d="M-6 -14c0-8 6-10 6-18c4 6 8 10 8 18Z" className="fp-flame" />
      </g>
    ),
  },
  dashboard: {
    label: 'Dashboard',
    place: 'The darbar hall',
    href: '/dashboard',
    art: (
      <g>
        <rect x="-58" y="-40" width="116" height="40" className="fp-stone" />
        <rect x="-62" y="-46" width="124" height="6" className="fp-stone-2" />
        {[-46, -24, -2, 20, 42].map(x => (
          <path key={x} d={`M${x - 6} 0V-22q0 -9 9 -12q9 3 9 12V0Z`} className="fp-window" />
        ))}
        <path d="M-22 -46a22 22 0 0 1 44 0Z" className="fp-light" />
        <path d="M0 -68V-76" className="fp-line" />
        <circle cx="0" cy="-77" r="2.4" className="fp-brass" />
        <Chhatri x={-50} y={-46} s={0.75} />
        <Chhatri x={50} y={-46} s={0.75} />
      </g>
    ),
  },
  account: {
    label: 'Your account',
    place: 'Your chamber',
    href: '/settings',
    art: (
      <g>
        <rect x="-30" y="-46" width="60" height="46" className="fp-stone" />
        <path d="M-36 -40h72l-6 -6h-60Z" className="fp-stone-2" />
        <rect x="-16" y="-34" width="32" height="5" className="fp-stone-2" />
        <path d="M-16 -29h32l-4 6h-24Z" className="fp-light" />
        <path d={arch(-8, -60, 16, 14)} className="fp-window" />
        <path d={arch(-8, -22, 16, 22)} className="fp-indigo" />
        <path d="M-20 -46a20 18 0 0 1 40 0Z" className="fp-light" />
        <circle cx="0" cy="-66" r="2" className="fp-brass" />
      </g>
    ),
  },
};
