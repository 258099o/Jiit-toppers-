import { LANDMARKS, type LandmarkKey } from './landmarks';

/** Which part of the fort a page header belongs to, from its place label. */
const REGION_BY_LABEL: Record<string, LandmarkKey> = {
  'My JIIT': 'portal',
  Timetable: 'timetable',
  'Mess menu': 'mess',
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

/** Shared gradient for every arched view of the sky. */
export function FortSkyDefs() {
  return (
    <defs>
      <linearGradient id="fort-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="fort-sky-top" />
        <stop offset="1" className="fort-sky-bottom" />
      </linearGradient>
    </defs>
  );
}

/**
 * The page's part of the fort, seen through a carved arched window: the
 * building drawn large against the sky, the blue city below. Decorative; the
 * heading beside it carries the meaning.
 */
export function RegionBanner({ region }: { region: LandmarkKey }) {
  const place = LANDMARKS[region];
  return (
    <figure className="region-banner" aria-hidden="true">
      <div className="region-banner-window">
        <svg viewBox="0 0 360 230" preserveAspectRatio="xMidYMax slice">
          <FortSkyDefs />
          <rect width="360" height="230" className="region-sky" />
          <circle cx="290" cy="62" r="22" className="fort-sun" />
          <path d="M0 150 L40 128 L80 144 L130 118 L180 140 L230 120 L290 138 L360 116 V230 H0Z" className="fort-hills" />
          <g className="fort-city">
            {[[8, 170, 26, 34], [36, 178, 20, 26], [214, 176, 22, 28], [240, 168, 28, 36], [272, 180, 18, 24], [294, 172, 26, 32], [324, 178, 30, 28]].map(([x, y, w, h]) => (
              <g key={`${x}`}>
                <rect x={x} y={y} width={w} height={h + 20} className="fp-blue-2" />
                <rect x={x + w / 2 - 3} y={y + 8} width="6" height="8" className="fp-indigo" />
              </g>
            ))}
          </g>
          <path d="M0 214 H360 V230 H0Z" className="fp-stone-2" />
          <g className="region-art" transform="translate(130 214) scale(1.7)">{place.art}</g>
        </svg>
      </div>
      <figcaption>{place.place}</figcaption>
    </figure>
  );
}
