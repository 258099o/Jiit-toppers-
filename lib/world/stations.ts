/**
 * Where the camera stands in the 3D fort for each part of the site.
 * Plain data (no three.js) so it can be read anywhere without loading WebGL.
 * Units are metres in the fort world; y is up, the main gate faces +z.
 */

export type Vec3 = readonly [number, number, number];
export type Station = { pos: Vec3; look: Vec3 };

/** Plateau height the fort stands on. */
export const TOP = 15;

/** Landing page: scrolling walks this path from the city to an aerial view. */
export const HOME_PATH: Station[] = [
  // Opening: the city, the fort to the right of the headline.
  { pos: [-26, 30, 150], look: [-34, 18, 0] },
  // The main gate, to the right of its panel.
  { pos: [-6, 22, 84], look: [-14, 20, 26] },
  // Over the gate into the sundial court and kitchen, left of the panel.
  { pos: [-6, 40, 40], look: [8, 16, -4] },
  // The records hall, right of the wide panel.
  { pos: [-44, 34, 24], look: [-30, 16, -14] },
  // The library tower and the watchtower, left of the panel.
  { pos: [-14, 34, 38], look: [30, 22, -8] },
  // The darbar hall, right of the panel.
  { pos: [-36, 38, 14], look: [-16, 22, -30] },
  // From the ramparts: the whole fort from above.
  { pos: [78, 82, 104], look: [0, 10, -6] },
];

export const STATIONS: Record<string, Station> = {
  portal: { pos: [12, 21, 58], look: [0, 20, 26] },
  timetable: { pos: [-4, 23, 28], look: [-22, 17, 10] },
  mess: { pos: [-14, 23, 12], look: [-32, 19, -6] },
  academics: { pos: [4, 24, 6], look: [-14, 19, -14] },
  vault: { pos: [20, 23, 16], look: [4, 25, -2] },
  exams: { pos: [40, 25, 0], look: [24, 27, -16] },
  careers: { pos: [46, 23, 22], look: [30, 18, 6] },
  campus: { pos: [-18, 11, 78], look: [-34, 4, 52] },
  community: { pos: [28, 22, 28], look: [14, 17, 12] },
  hackathons: { pos: [52, 13, 78], look: [36, 4, 54] },
  dashboard: { pos: [16, 25, -6], look: [0, 21, -30] },
  account: { pos: [-10, 22, -10], look: [-26, 18, -26] },
  elsewhere: { pos: [-34, 36, 96], look: [0, 16, 0] },
};

const BY_PREFIX: Array<[string, string]> = [
  ['/portal', 'portal'],
  ['/timetable', 'timetable'],
  ['/mess', 'mess'],
  ['/calendar', 'timetable'],
  ['/academics', 'academics'],
  ['/vault', 'vault'],
  ['/exams', 'exams'],
  ['/careers', 'careers'],
  ['/campus', 'campus'],
  ['/rooms', 'campus'],
  ['/community', 'community'],
  ['/hackathons', 'hackathons'],
  ['/dashboard', 'dashboard'],
  ['/settings', 'account'],
  ['/account', 'account'],
  ['/notifications', 'account'],
];

/** 'home' for the landing page, otherwise the station key for a route. */
export function stationFor(pathname: string): string {
  if (pathname === '/') return 'home';
  return BY_PREFIX.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1] ?? 'elsewhere';
}
