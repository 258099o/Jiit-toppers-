'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { festivalOn, istYmd, nextFestival, type FestivalLook } from '@/lib/calendar/festivals.mjs';
import { JIIT_NOIDA, timeOfDay, WEATHER_LABEL, WEATHERS } from '@/lib/world/sky.mjs';
import { useCampusWeather, useWorldPrefs, type WorldPrefs } from '@/lib/world/world-prefs';

const FESTIVAL_LABEL: Record<FestivalLook, string> = {
  diwali: 'Diwali lamps',
  holi: 'Holi colours',
  tricolour: 'Tricolour',
  lights: 'Fairy lights',
  eid: 'Eid lanterns',
};

const clock = (iso: string | null) => {
  if (!iso) return null;
  const [h, m] = iso.slice(11, 16).split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

const shortDate = (ymd: string) =>
  new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Today's India date, read on the client only (the server render shows none). */
function useToday() {
  return useSyncExternalStore(
    () => () => {},
    () => istYmd(),
    () => null,
  );
}

const subscribeMinute = (callback: () => void) => {
  const id = window.setInterval(callback, 60000);
  return () => window.clearInterval(id);
};

/** Morning, afternoon, evening or night at JIIT right now (client only). */
function usePartOfDay() {
  return useSyncExternalStore(subscribeMinute, () => timeOfDay(Date.now(), JIIT_NOIDA.lat, JIIT_NOIDA.lon), () => null);
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (next: T) => void }) {
  return (
    <fieldset className="stack stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="small strong">{label}</legend>
      <div className="chip-group" role="radiogroup" aria-label={label}>
        {options.map(([key, text]) => (
          <button key={key} type="button" role="radio" aria-checked={value === key} className={`chip${value === key ? ' is-active' : ''}`} onClick={() => onChange(key)}>
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Settings for the fort behind every page: weather and festival decorations. */
export function WorldSettings() {
  const [prefs, setPrefs] = useWorldPrefs();
  const live = useCampusWeather();
  const today = useToday();
  const partOfDay = usePartOfDay();
  const festival = today ? festivalOn(today) : null;
  const upcoming = today ? nextFestival(today) : null;
  const update = (patch: Partial<WorldPrefs>) => setPrefs({ ...prefs, ...patch });

  const liveLabel =
    live.status === 'ok' && live.data
      ? `Live at JIIT (${WEATHER_LABEL[live.data.weather].toLowerCase()}${live.data.temperatureC != null ? `, ${Math.round(live.data.temperatureC)}°C` : ''})`
      : 'Live at JIIT';

  return (
    <div className="stack">
      <p className="small" aria-live="polite">
        {partOfDay && `It's ${partOfDay} at JIIT. `}
        {live.status === 'loading' && 'Checking the weather on campus…'}
        {live.status === 'unavailable' && 'Live weather is unavailable right now, so the sky shows clear weather.'}
        {live.status === 'ok' && live.data && (
          <>
            Now at JIIT Noida: {WEATHER_LABEL[live.data.weather].toLowerCase()}
            {live.data.temperatureC != null && `, ${Math.round(live.data.temperatureC)}°C`}
            {clock(live.data.sunrise) && clock(live.data.sunset) && `. Sunrise ${clock(live.data.sunrise)}, sunset ${clock(live.data.sunset)}`}.
          </>
        )}{' '}
        {festival ? `${festival.greeting}! The fort is decorated today.` : upcoming ? `Next festival: ${upcoming.festival.name} on ${shortDate(upcoming.date)}.` : null}
      </p>

      <Choice
        label="Time of day"
        value={prefs.sky}
        onChange={sky => update({ sky })}
        options={[['live', 'Real time at JIIT'], ['day', 'Always day'], ['night', 'Always night']]}
      />
      <Choice
        label="Weather"
        value={prefs.weather}
        onChange={weather => update({ weather })}
        options={[['live', liveLabel], ...WEATHERS.map(w => [w, WEATHER_LABEL[w]] as [WorldPrefs['weather'], string])]}
      />
      <Choice
        label="Festival decorations"
        value={prefs.festival}
        onChange={festival => update({ festival })}
        options={[['auto', 'From the calendar'], ['none', 'None'], ...(Object.keys(FESTIVAL_LABEL) as FestivalLook[]).map(k => [k, FESTIVAL_LABEL[k]] as [WorldPrefs['festival'], string])]}
      />
      <Choice
        label="People and animals"
        value={prefs.life}
        onChange={life => update({ life })}
        options={[['on', 'Walking about'], ['off', 'Standing still']]}
      />
      <p className="small muted">
        Real time places the sun where it is over JIIT right now, so the fort has its morning light, midday sun, evening glow and night sky. The page colours follow the theme above. People, animals and birds stay still if your device asks for reduced motion. Festival dates come from the{' '}
        <Link href="/calendar">JIIT academic calendar</Link>. Weather data by{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
        .
      </p>
    </div>
  );
}
