import 'server-only';
import { getCircuitBreaker } from '@/lib/http/circuit-breaker.mjs';
import { JIIT_NOIDA, weatherFromCode, type Weather } from '@/lib/world/sky.mjs';

const weatherBreaker = getCircuitBreaker('open-meteo', { failureThreshold: 4, cooldownMs: 60_000 });

const SOURCE = 'https://open-meteo.com/';
const URL_NOW =
  'https://api.open-meteo.com/v1/forecast' +
  `?latitude=${JIIT_NOIDA.lat}&longitude=${JIIT_NOIDA.lon}` +
  '&current=temperature_2m,weather_code,cloud_cover,is_day,visibility,precipitation,wind_speed_10m' +
  '&daily=sunrise,sunset&timezone=Asia%2FKolkata&forecast_days=1';

type OpenMeteo = {
  current?: { time?: string; temperature_2m?: number; weather_code?: number; cloud_cover?: number; is_day?: number; visibility?: number; precipitation?: number; wind_speed_10m?: number };
  daily?: { sunrise?: string[]; sunset?: string[] };
};

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export type CampusWeather = {
  place: string;
  observedAt: string | null;
  weather: Weather;
  code: number | null;
  temperatureC: number | null;
  cloudCover: number | null;
  visibilityM: number | null;
  precipitationMm: number | null;
  windKmh: number | null;
  isDay: boolean;
  sunrise: string | null;
  sunset: string | null;
  source: string;
};

/** Current weather at the JIIT Noida campus from Open-Meteo (no key, nothing about the user is sent). Cached 15 minutes. */
export async function loadCampusWeather(): Promise<CampusWeather | null> {
  if (!weatherBreaker.canAttempt()) return null;
  try {
    const response = await fetch(URL_NOW, { next: { revalidate: 900 }, signal: AbortSignal.timeout(6000) });
    if (!response.ok) {
      weatherBreaker.recordFailure();
      return null;
    }
    weatherBreaker.recordSuccess();
    const data = (await response.json()) as OpenMeteo;
    const c = data.current ?? {};
    const code = num(c.weather_code);
    const visibility = num(c.visibility);
    return {
      place: 'JIIT Noida (Sector 62)',
      observedAt: typeof c.time === 'string' ? `${c.time}+05:30` : null,
      weather: weatherFromCode(code, visibility ?? undefined),
      code,
      temperatureC: num(c.temperature_2m),
      cloudCover: num(c.cloud_cover),
      visibilityM: visibility,
      precipitationMm: num(c.precipitation),
      windKmh: num(c.wind_speed_10m),
      isDay: c.is_day === 1,
      sunrise: data.daily?.sunrise?.[0] ?? null,
      sunset: data.daily?.sunset?.[0] ?? null,
      source: SOURCE,
    };
  } catch {
    weatherBreaker.recordFailure();
    return null;
  }
}
