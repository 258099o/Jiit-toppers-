/**
 * Sky maths for the fort world, plain JS so it runs in tests, on the server,
 * in the pre-paint theme script and in the browser.
 */

/** JIIT Noida, Sector 62 campus. */
export const JIIT_NOIDA = { lat: 28.6304, lon: 77.3721, timezone: 'Asia/Kolkata' };

/**
 * Sun elevation above the horizon in degrees (NOAA approximation, within
 * about half a degree). Self-contained so it can be inlined as a string.
 */
export function solarElevation(ms, lat, lon) {
  var rad = Math.PI / 180;
  var d = ms / 86400000 - 10957.5; // days since 2000-01-01 12:00 UTC
  var g = (357.529 + 0.98560028 * d) * rad;
  var q = 280.459 + 0.98564736 * d;
  var L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  var e = (23.439 - 0.00000036 * d) * rad;
  var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  var dec = Math.asin(Math.sin(e) * Math.sin(L));
  var gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  var ha = ((gmst * 15 + lon) * rad) - ra;
  var alt = Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha));
  return alt / rad;
}

/** Sun azimuth in degrees clockwise from north. */
export function solarAzimuth(ms, lat, lon) {
  const rad = Math.PI / 180;
  const d = ms / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = ((gmst * 15 + lon) * rad) - ra;
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat * rad) - Math.sin(lat * rad) * Math.cos(ha));
  return ((az / rad) % 360 + 360) % 360;
}

/**
 * The moon as seen from a place: elevation and azimuth (degrees, azimuth
 * clockwise from north), the lit fraction of its disc (0 new, 1 full) and
 * whether it is waxing. Low-precision lunar theory (main terms of the
 * moon's longitude, latitude and anomaly; about a degree), plenty for the sky.
 */
export function moonPosition(ms, lat, lon) {
  const rad = Math.PI / 180;
  const d = ms / 86400000 - 10957.5;
  // The moon's mean longitude, mean anomaly and argument of latitude.
  const L = 218.316 + 13.176396 * d;
  const M = (134.963 + 13.064993 * d) * rad;
  const F = (93.272 + 13.22935 * d) * rad;
  const lambda = (L + 6.289 * Math.sin(M)) * rad; // ecliptic longitude
  const beta = 5.128 * Math.sin(F) * rad; // ecliptic latitude
  const e = 23.4397 * rad;
  const ra = Math.atan2(Math.sin(lambda) * Math.cos(e) - Math.tan(beta) * Math.sin(e), Math.cos(lambda));
  const dec = Math.asin(Math.sin(beta) * Math.cos(e) + Math.cos(beta) * Math.sin(e) * Math.sin(lambda));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lon) * rad - ra;
  const phi = lat * rad;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha));
  // Phase from the moon's elongation from the sun along the ecliptic.
  const g = (357.529 + 0.98560028 * d) * rad;
  const sunLon = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const elong = Math.acos(Math.cos(beta) * Math.cos(lambda - sunLon));
  return {
    elevation: alt / rad,
    azimuth: ((az / rad) % 360 + 360) % 360,
    illumination: (1 - Math.cos(elong)) / 2,
    waxing: Math.sin(lambda - sunLon) > 0,
  };
}

/** Below this elevation the site counts as "night" for the Sky theme. */
export const NIGHT_BELOW = -4;

/** 0 at night, 1 in full day, smooth through civil twilight. */
export function daylightFor(elevation) {
  const t = Math.min(1, Math.max(0, (elevation + 7) / 13));
  return t * t * (3 - 2 * t);
}

export function phaseFor(elevation) {
  if (elevation < -6) return 'night';
  if (elevation < 8) return 'twilight';
  return 'day';
}

/** Looks a visitor can pick. Snow is left out on purpose: it shows only when it really snows on campus. */
export const WEATHERS = /** @type {const} */ (['clear', 'clouds', 'haze', 'fog', 'rain', 'storm']);

/** WMO weather interpretation codes (as used by Open-Meteo) to a look. */
export function weatherFromCode(code, visibilityMetres) {
  if (typeof code !== 'number' || !Number.isFinite(code)) return 'clear';
  if (code >= 95) return 'storm';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 71 && code <= 86) return 'snow';
  if (code === 45 || code === 48) return 'fog';
  if (typeof visibilityMetres === 'number' && visibilityMetres < 2500) return 'haze';
  if (code === 3) return 'clouds';
  if (code === 2) return 'clouds';
  return 'clear';
}

export const WEATHER_LABEL = { clear: 'Clear', clouds: 'Cloudy', haze: 'Hazy', fog: 'Foggy', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorm' };

/** Morning, afternoon, evening or night at a place, from where the sun is. */
export function timeOfDay(ms, lat, lon) {
  const el = solarElevation(ms, lat, lon);
  const rising = solarAzimuth(ms, lat, lon) < 180;
  if (el < -6) return 'night';
  if (el < 12) return rising ? 'morning' : 'evening';
  return rising ? 'morning' : 'afternoon';
}
