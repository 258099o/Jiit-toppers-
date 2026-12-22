import { LANDMARKS, type LandmarkKey } from './landmarks';

/** Which map region a page header belongs to, from its place label. */
const REGION_BY_LABEL: Record<string, LandmarkKey> = {
  'My JIIT': 'portal',
  Academics: 'academics',
  'Study Vault': 'vault',
  Exams: 'exams',
  Careers: 'careers',
  Campus: 'campus',
  Community: 'community',
  Hackathons: 'hackathons',
  Dashboard: 'dashboard',
  Account: 'account',
  Staff: 'account',
};

export function regionFor(label: string): LandmarkKey | undefined {
  return REGION_BY_LABEL[label];
}

/**
 * The corner of the semester map a page lives on: its landmark drawn large,
 * the trail walking in from the edge and a "you are here" pin. Decorative;
 * the heading beside it carries the meaning.
 */
export function RegionBanner({ region }: { region: LandmarkKey }) {
  const place = LANDMARKS[region];
  return (
    <div className="region-banner" aria-hidden="true">
      <svg viewBox="0 0 440 200" preserveAspectRatio="xMidYMax meet">
        <rect width="440" height="200" rx="20" className="quest-paper-bg" />
        <path d="M0 120 Q70 84 150 108 T300 98 T440 92 V0 H0Z" className="quest-sky" />
        <circle cx="372" cy="48" r="20" className="quest-sun" />
        <path d="M0 122 Q70 86 150 110 T300 100 T440 94" className="quest-contour" />
        <path d="M0 150 Q110 128 220 144 T440 136" className="quest-contour" />
        <g className="quest-cloud region-cloud"><ellipse cx="110" cy="44" rx="34" ry="10" /><ellipse cx="128" cy="36" rx="20" ry="10" /></g>
        <path d="M20 196 C80 180 120 196 170 178 S250 150 290 172" pathLength={1} className="region-trail" />
        {[[56, 150, 0.9], [76, 160, 0.7], [400, 168, 0.85], [420, 178, 0.7], [180, 140, 0.6]].map(([x, y, s]) => (
          <path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} d="M0 0 V-6 M-9 -6 L0 -26 L9 -6Z" className="quest-tree" />
        ))}
        <ellipse cx="320" cy="182" rx="70" ry="12" className="quest-place-ground" />
        <g className="region-landmark" transform="translate(320 182) scale(1.75)">{place.art}</g>
        <g className="region-pin" transform="translate(240 150)">
          <path d="M0 0 C-10 -12 -12 -18 -12 -24 a12 12 0 0 1 24 0 c0 6 -2 12 -12 24Z" className="quest-honey" />
          <circle cy="-24" r="4.5" className="quest-paper" />
        </g>
        <text x="186" y="196" className="quest-hand region-here">you are here</text>
      </svg>
    </div>
  );
}
