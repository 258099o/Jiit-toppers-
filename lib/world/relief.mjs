/** Shape of surfaces, plain JS so it can be tested without WebGL. */

/** The steepest slope a slope picture can hold: heights climbed over one tile's width. */
export const MAX_SLOPE = 96;

/**
 * A normal map from the heights a texture keeps in alpha. Red and green hold how
 * fast the surface falls along u and v (128 is level), so one picture serves any
 * depth and tile size. Wraps round, as the textures do.
 *
 * @param {Uint8Array | Uint8ClampedArray} rgba
 * @param {number} size
 * @param {Uint8Array} [out]
 */
export function slopesFrom(rgba, size, out = new Uint8Array(size * size * 2)) {
  const scale = (size / 2 / 255 / MAX_SLOPE) * 127;
  const byte = v => Math.min(255, Math.max(1, Math.round(128 + v)));
  for (let y = 0; y < size; y += 1) {
    const row = y * size;
    const up = ((y + 1) % size) * size;
    const down = ((y + size - 1) % size) * size;
    for (let x = 0; x < size; x += 1) {
      const right = rgba[(row + ((x + 1) % size)) * 4 + 3];
      const left = rgba[(row + ((x + size - 1) % size)) * 4 + 3];
      out[(row + x) * 2] = byte((left - right) * scale);
      out[(row + x) * 2 + 1] = byte((rgba[(down + x) * 4 + 3] - rgba[(up + x) * 4 + 3]) * scale);
    }
  }
  return out;
}

const ramp = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Spreads evenly spaced lines (-1 to 1) so they crowd towards the middle, where the camera is. */
export const crowd = u => u * (0.22 + 0.78 * u * u);

/** The loch below the hills: an ellipse beyond the town, seen to the left of the fort from the landing page. */
export const LOCH = { x: -135, z: -275, rx: 130, rz: 62, level: -1.5 };

/** 0 in the middle of the loch, 1 on its mean shore. The shore wanders in and out. */
export const lochAt = (x, z) => Math.hypot((x - LOCH.x) / LOCH.rx, (z - LOCH.z) / LOCH.rz) * (1 + 0.1 * Math.sin(x * 0.045 + 1) + 0.07 * Math.sin(z * 0.08 - x * 0.02));

/** The road and the two squares stay level: lamps, stalls and paving stand on them. */
const paved = (x, z) => Math.min(Math.abs(x - 6) - 5, Math.hypot(x + 34, z - 52) - 14, Math.hypot(x - 36, z - 54) - 16);

/**
 * Finer ground: gullies and spurs on the hills, hummocks on the heath, gentle
 * unevenness between the houses, and the bed of the loch.
 *
 * @param {number} y the coarse height here
 * @param {number} hill how much of it is mountain, in metres
 */
export function fineGround(x, z, y, hill) {
  const d = Math.hypot(x, z - 30);
  const spurs = (1 - Math.abs(Math.sin(x * 0.034 + Math.sin(z * 0.021) * 1.9))) * 9 + Math.sin(x * 0.071 - z * 0.063) * 3 - 4;
  let out = y + spurs * Math.min(1, hill / 60);
  const hummocks = Math.sin(x * 0.17 + Math.sin(z * 0.11) * 1.3) * Math.cos(z * 0.19 - x * 0.05);
  out += hummocks * 0.9 * ramp(195, 260, d) * (1 - Math.min(1, hill / 30));
  // Low enough that it never covers feet or doorsteps.
  if (d < 260) out += (hummocks * 0.5 + 0.5) * 0.2 * ramp(1, 7, paved(x, z)) * (1 - ramp(195, 260, d));
  const shore = lochAt(x, z);
  if (shore < 2.2) {
    out += (Math.max(out, 0.8) - out) * (1 - ramp(1.6, 2.2, shore));
    out += (-7 - out) * (1 - ramp(0.8, 1.2, shore));
  }
  return out;
}
