import type { ReactNode } from 'react';

/**
 * Hand-inked landmarks for each place on the semester map. Plain SVG, so
 * server and client components can both draw them. Each sits on its base
 * line at (0, 0) and rises upward.
 */

export type LandmarkKey = 'portal' | 'academics' | 'vault' | 'exams' | 'campus' | 'community' | 'careers' | 'hackathons' | 'dashboard' | 'account';

const ink = 'quest-ink';

export const LANDMARKS: Record<LandmarkKey, { label: string; href: string; art: ReactNode }> = {
  portal: {
    label: 'My JIIT',
    href: '/portal',
    art: (
      <g>
        <rect x="-24" y="-34" width="48" height="34" className="quest-paper" />
        <path d="M-30 -32 L0 -58 L30 -32Z" className="quest-honey" />
        <rect x="-7" y="-20" width="14" height="20" className="quest-lapis" />
        <path d="M18 -48 V-76 M18 -76 L34 -70 L18 -64" className={ink} fill="none" />
        <path d="M18 -76 L34 -70 L18 -64Z" className="quest-honey" />
      </g>
    ),
  },
  academics: {
    label: 'Academics',
    href: '/academics',
    art: (
      <g>
        <path d="M-18 0 V-74 H-22 V-84 H-14 V-78 H-6 V-84 H6 V-78 H14 V-84 H22 V-74 H18 V0Z" className="quest-paper" />
        <path d="M-7 -40 a7 7 0 0 1 14 0 V-28 H-7Z" className="quest-lapis" />
        <path d="M-10 -58 h20 M-10 -14 h20" className={ink} />
        <path d="M-26 0 H26" className={ink} />
      </g>
    ),
  },
  vault: {
    label: 'Study Vault',
    href: '/vault',
    art: (
      <g>
        <path d="M-34 -36 L0 -56 L34 -36Z" className="quest-paper" />
        <rect x="-32" y="-36" width="64" height="6" className="quest-sand" />
        {[-24, -8, 8, 24].map(cx => <rect key={cx} x={cx - 3} y="-30" width="6" height="26" className="quest-paper" />)}
        <rect x="-36" y="-4" width="72" height="6" className="quest-sand" />
        <circle cx="0" cy="-44" r="3.5" className="quest-honey" />
      </g>
    ),
  },
  exams: {
    label: 'Exams',
    href: '/exams',
    art: (
      <g>
        <path d="M-40 0 V-30 Q0 -52 40 -30 V0Z" className="quest-paper" />
        {[-28, -14, 0, 14, 28].map(cx => <path key={cx} d={`M${cx - 4} 0 V-10 a4 4 0 0 1 8 0 V0`} className="quest-lapis" />)}
        {[-21, -7, 7, 21].map(cx => <path key={cx} d={`M${cx - 3} -18 V-24 a3 3 0 0 1 6 0 V-18Z`} className="quest-lapis" />)}
        <path d="M0 -44 V-62 L14 -57 L0 -52" className="quest-honey" />
      </g>
    ),
  },
  campus: {
    label: 'Campus',
    href: '/campus',
    art: (
      <g>
        <rect x="-13" y="-64" width="26" height="64" className="quest-paper" />
        <path d="M-17 -64 L0 -84 L17 -64Z" className="quest-lapis" />
        <circle cx="0" cy="-46" r="8" className="quest-honey" />
        <path d="M0 -46 V-51 M0 -46 L4 -44" className={ink} />
        <rect x="-5" y="-16" width="10" height="16" className="quest-lapis" />
      </g>
    ),
  },
  community: {
    label: 'Community',
    href: '/community',
    art: (
      <g>
        <path d="M-22 -2 L22 -10 M-22 -10 L22 -2" className={ink} strokeWidth="5" />
        <path className="quest-flame" d="M0 -12 C-12 -22 -6 -34 0 -46 C2 -36 12 -30 8 -18 C6 -14 4 -12 0 -12Z" />
        <circle cx="-34" cy="-6" r="6" className="quest-lapis" /><circle cx="34" cy="-6" r="6" className="quest-lapis" />
        <path d="M-40 0 a6 6 0 0 1 12 0 M28 0 a6 6 0 0 1 12 0" className="quest-lapis" />
      </g>
    ),
  },
  careers: {
    label: 'Careers',
    href: '/careers',
    art: (
      <g>
        <path d="M-10 0 L-7 -60 H7 L10 0Z" className="quest-paper" />
        <path d="M-9 -22 H9 M-8 -42 H8" className="quest-stripe" />
        <rect x="-9" y="-72" width="18" height="12" className="quest-honey" />
        <path d="M-12 -72 L0 -82 L12 -72Z" className="quest-lapis" />
        <path className="quest-beam" d="M9 -68 L64 -90 L64 -50Z" />
      </g>
    ),
  },
  hackathons: {
    label: 'Hackathons',
    href: '/hackathons',
    art: (
      <g>
        <path d="M-28 -24 H22 Q30 -24 32 -16 H14 L8 -8 H-8 L-14 -16 H-28Z" className="quest-lapis" />
        <rect x="-10" y="-8" width="20" height="8" className="quest-lapis" />
        <path d="M-18 0 H18" className={ink} />
        <g className="quest-sparks"><path d="M-6 -30 L-12 -42 M2 -30 L4 -46 M10 -30 L18 -40" className="quest-honey-line" /></g>
      </g>
    ),
  },
  dashboard: {
    label: 'Base camp',
    href: '/dashboard',
    art: (
      <g>
        <path d="M-34 0 L0 -54 L34 0Z" className="quest-honey" />
        <path d="M0 -54 L-10 0 M0 -54 L10 0" className={ink} />
        <path d="M-8 0 L0 -18 L8 0Z" className="quest-lapis" />
        <path d="M0 -54 V-70 L14 -65 L0 -60" className="quest-lapis" />
      </g>
    ),
  },
  account: {
    label: 'Your cabin',
    href: '/settings',
    art: (
      <g>
        <rect x="-26" y="-30" width="52" height="30" className="quest-sand" />
        <path d="M-32 -28 L0 -54 L32 -28Z" className="quest-lapis" />
        <rect x="-6" y="-18" width="12" height="18" className="quest-honey" />
        <rect x="12" y="-24" width="9" height="9" className="quest-paper" />
        <path d="M18 -44 V-58 h8 V-38" className="quest-paper" />
      </g>
    ),
  },
};
