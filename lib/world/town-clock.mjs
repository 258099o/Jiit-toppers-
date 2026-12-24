/**
 * The town's day, by the clock in India: who is out and about, and how many
 * windows still have a lamp lit. Pure functions of the hour (0 to 24,
 * fractional), so the fort world and the tests agree.
 */

/** [hour, share] points; straight lines between them, wrapping at midnight. */
const OUT = [
  [0, 0.03], [4.5, 0.02], // asleep; only the watch and a stray night owl
  [5.5, 0.12], [6.5, 0.4], // early risers: bakers, carters, milkmen
  [8.5, 0.85], [12.5, 0.95], // the morning's work and markets
  [14, 0.7], [15.5, 0.9], // a quieter hour after the midday meal
  [18.5, 0.95], [20.5, 0.65], // evening crowds, then supper at home
  [22, 0.25], [23.2, 0.06], [24, 0.03], // to bed
];

const LAMPS = [
  [0, 0.22], [4.5, 0.18], [5.5, 0.45], [7, 0.6], // a few lamps through the night, more at dawn
  [12, 1], [21, 1], // every room lit in the evening
  [22.5, 0.7], [23.5, 0.35], [24, 0.22], // put out as people go to bed
];

function curve(points, hour) {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 1; i < points.length; i += 1) {
    const [h1, v1] = points[i];
    const [h0, v0] = points[i - 1];
    if (h <= h1) return v0 + ((v1 - v0) * (h - h0)) / (h1 - h0 || 1);
  }
  return points[points.length - 1][1];
}

/** Share of townsfolk out of doors (0 to 1) at an hour. */
export function townActivity(hour) {
  return curve(OUT, hour);
}

/** Share of house windows lit after dark (0 to 1) at an hour. */
export function lampShare(hour) {
  return curve(LAMPS, hour);
}

/** The hour in India (0 to 24, fractional) at a moment. */
export function istHour(ms = Date.now()) {
  return (((ms / 3_600_000 + 5.5) % 24) + 24) % 24;
}
