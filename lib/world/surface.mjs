import { daylightFor, WEATHER_LABEL } from './sky.mjs';

/**
 * How each kind of weather looks on the fort, plain JS so it can be tested
 * without WebGL. Everything is a number (or a list of them), so one weather can
 * turn into the next bit by bit.
 *
 * cover, density: clouds. sun: how much sunlight gets through. light: how bright
 * the sky's own light is. fog: how thick the air is. tint, tintAmt: the colour
 * of that air (sRGB, 0 to 1). veil: how far the air hides the sky behind it.
 * mie: dust and droplets round the sun. shafts: how well sunbeams show.
 * wet: puddles and shine. wind: 1 is a light breeze. warm: cold blue (-1) to dusty
 * gold (1) light. vivid: how much richer or greyer colours look.
 */
const LOOKS = {
  clear: { cover: 0.32, density: 0.45, sun: 1, light: 1, fog: 1, tint: [1, 1, 1], tintAmt: 0, veil: 0, mie: 1, exposure: 1, stars: 1, shafts: 0.8, rain: 0, snow: 0, wet: 0, wind: 1, warm: 0, vivid: 0.04 },
  clouds: { cover: 0.78, density: 0.72, sun: 0.5, light: 0.85, fog: 1.4, tint: [0.72, 0.7, 0.67], tintAmt: 0.35, veil: 0.12, mie: 1.8, exposure: 0.95, stars: 0.3, shafts: 0.25, rain: 0, snow: 0, wet: 0, wind: 1.25, warm: -0.1, vivid: -0.06 },
  haze: { cover: 0.4, density: 0.45, sun: 0.7, light: 0.9, fog: 2.4, tint: [0.8, 0.72, 0.58], tintAmt: 0.5, veil: 0.4, mie: 3, exposure: 1, stars: 0.4, shafts: 1, rain: 0, snow: 0, wet: 0, wind: 0.5, warm: 0.8, vivid: -0.08 },
  fog: { cover: 0.6, density: 0.6, sun: 0.32, light: 0.8, fog: 5.5, tint: [0.8, 0.78, 0.76], tintAmt: 0.8, veil: 0.97, mie: 1.8, exposure: 0.95, stars: 0, shafts: 0, rain: 0, snow: 0, wet: 0.25, wind: 0.35, warm: 0, vivid: -0.18 },
  rain: { cover: 0.96, density: 0.92, sun: 0.22, light: 0.7, fog: 2.6, tint: [0.5, 0.54, 0.59], tintAmt: 0.6, veil: 0.72, mie: 1.8, exposure: 0.82, stars: 0, shafts: 0, rain: 1, snow: 0, wet: 1, wind: 1.5, warm: -0.5, vivid: -0.16 },
  storm: { cover: 1, density: 1, sun: 0.12, light: 0.6, fog: 3.1, tint: [0.3, 0.33, 0.39], tintAmt: 0.72, veil: 0.82, mie: 1.8, exposure: 0.7, stars: 0, shafts: 0, rain: 1, snow: 0, wet: 1, wind: 2.4, warm: -0.8, vivid: -0.22 },
  // Only live campus weather can say 'snow' (see WEATHERS), so festival snowfall never settles.
  snow: { cover: 0.9, density: 0.75, sun: 0.4, light: 0.85, fog: 2.4, tint: [0.76, 0.79, 0.82], tintAmt: 0.6, veil: 0.6, mie: 1.8, exposure: 0.92, stars: 0, shafts: 0, rain: 0, snow: 1, wet: 0, wind: 0.8, warm: -0.5, vivid: -0.12 },
};

/** The look for a kind of weather; anything unknown counts as clear. */
export const lookFor = weather => (Object.hasOwn(WEATHER_LABEL, weather) ? LOOKS[weather] : LOOKS.clear);

/** Part way from one look to another: 0 is all `from`, 1 is all `to`. */
export function mixLooks(from, to, t) {
  const mix = (a, b) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i])) : a + (b - a) * t);
  return Object.fromEntries(Object.keys(from).map(key => [key, mix(from[key], to[key])]));
}

/** Smooth step from 0 at `a` to 1 at `b`. */
const ramp = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How strongly sun shafts can show (0 to 1) for a sun this high: at their best when it is low, none at night or midday. */
export const shaftStrength = elevation => ramp(1, 7, elevation) * (1 - ramp(22, 48, elevation));

/** Colour of sunrise and sunset along the horizon (0 to 1): strongest with the sun on it, gone by day and by night. */
export const horizonGlow = elevation => ramp(-9, -0.5, elevation) * (1 - ramp(2, 15, elevation));

/**
 * The colour grade for the hour and the weather, as changes to the fort's usual
 * one: gold and violet at sunrise and sunset, blue and quiet at night, cold in
 * the rain, dusty in haze. All zero would be the usual grade.
 *
 * @returns {{ shadows: number[], lights: number[], vivid: number }} added to red, green and blue
 */
export function gradeFor(elevation, look) {
  const gold = horizonGlow(elevation) * (1 - look.veil);
  const night = 1 - daylightFor(elevation);
  const { warm } = look;
  return {
    shadows: [0.02 * gold - 0.03 * night + 0.03 * warm, -0.02 * gold, 0.06 * gold + 0.05 * night - 0.05 * warm],
    lights: [0.06 * gold - 0.03 * night + 0.05 * warm, 0.01 * gold, -0.08 * gold + 0.04 * night - 0.07 * warm],
    vivid: 0.08 * gold - 0.1 * night + look.vivid,
  };
}

/**
 * Softens a square one-byte picture in place: a box blur each way, twice, which
 * is close to a gaussian. Pixels beyond the edge count as the edge itself.
 *
 * @param {Uint8Array} data
 * @param {number} size
 * @param {number} radius
 */
export function softBlur(data, size, radius) {
  const line = new Uint8Array(size);
  const width = radius * 2 + 1;
  const run = (start, step) => {
    for (let i = 0; i < size; i += 1) line[i] = data[start + i * step];
    let sum = line[0] * (radius + 1);
    for (let i = 1; i <= radius; i += 1) sum += line[Math.min(size - 1, i)];
    for (let i = 0; i < size; i += 1) {
      data[start + i * step] = Math.round(sum / width);
      sum += line[Math.min(size - 1, i + radius + 1)] - line[Math.max(0, i - radius)];
    }
  };
  for (let pass = 0; pass < 2; pass += 1) {
    for (let y = 0; y < size; y += 1) run(y * size, 1);
    for (let x = 0; x < size; x += 1) run(x, size);
  }
  return data;
}
