'use client';

import { useSyncExternalStore } from 'react';
import { JIIT_NOIDA, timeOfDay, WEATHER_LABEL } from '@/lib/world/sky.mjs';
import { useCampusWeather } from '@/lib/world/world-prefs';

const subscribe = (onChange: () => void) => {
  const id = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(id);
};
const minuteNow = () => Math.floor(Date.now() / 60_000);

/** One quiet line: the real part of day and weather on campus right now. */
export function CampusNow({ className = 'tiny muted', note }: { className?: string; note?: string }) {
  const minute = useSyncExternalStore(subscribe, minuteNow, () => 0);
  const { status, data } = useCampusWeather();
  if (!minute) return null;
  const part = timeOfDay(minute * 60_000, JIIT_NOIDA.lat, JIIT_NOIDA.lon);
  const weather = status === 'ok' && data
    ? `${WEATHER_LABEL[data.weather].toLowerCase()}${data.temperatureC != null ? `, ${Math.round(data.temperatureC)}°C` : ''}`
    : null;
  return (
    <p className={className} aria-live="off">
      {part[0].toUpperCase() + part.slice(1)} at JIIT Noida{weather ? `: ${weather}` : ''}.{note ? ` ${note}` : ''}
    </p>
  );
}
