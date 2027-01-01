'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { comingFestival, festivalOn, festivalsToPreview, istYmd, nextFestival, previewedFestival } from '@/lib/calendar/festivals.mjs';
import { JIIT_NOIDA, timeOfDay, WEATHER_LABEL, WEATHERS } from '@/lib/world/sky.mjs';
import { useCampusWeather, useWorldPrefs, type WorldPrefs } from '@/lib/world/world-prefs';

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

const PREVIEWS = festivalsToPreview();

/** Settings for the fort behind every page: weather and festival decorations. */
export function WorldSettings() {
  const [prefs, setPrefs] = useWorldPrefs();
  const live = useCampusWeather();
  const today = useToday();
  const partOfDay = usePartOfDay();
  const festival = today ? festivalOn(today) : null;
  const upcoming = today ? nextFestival(today) : null;
  const coming = today ? comingFestival(today) : null;
  const off = prefs.festival === 'none';
  const preview = today ? previewedFestival(prefs, today) : null;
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
        {festival ? `${festival.greeting}!${off ? '' : ' The fort is decorated today.'}` : upcoming ? `Next festival: ${upcoming.festival.name} on ${shortDate(upcoming.date)}.${coming && !off ? ` The fort is dressed up early for ${coming.festival.name}.` : ''}` : null}
      </p>

      <Choice
        label="Weather"
        value={prefs.weather}
        onChange={weather => update({ weather })}
        options={[['live', liveLabel], ...WEATHERS.map(w => [w, WEATHER_LABEL[w]] as [WorldPrefs['weather'], string])]}
      />
      <Choice
        label="People and animals"
        value={prefs.life}
        onChange={life => update({ life })}
        options={[['on', 'Walking about'], ['off', 'Standing still']]}
      />
      <Choice
        label="Festival effects"
        value={off ? 'off' : 'on'}
        onChange={next => update({ festival: next === 'off' ? 'none' : 'auto', previewDay: null })}
        options={[['on', 'On festival days'], ['off', 'Off']]}
      />
      <p className="small muted">The biggest festivals start a few days early. Off also stops festival and event pop-ups.</p>
      {!off && (
        <div className="stack stack-sm">
          <label className="small strong" htmlFor="festival-preview">Preview a festival</label>
          <select
            id="festival-preview"
            className="select"
            style={{ maxWidth: 340 }}
            value={preview?.key ?? ''}
            onChange={event => update(event.target.value ? { festival: event.target.value, previewDay: istYmd() } : { festival: 'auto', previewDay: null })}
          >
            <option value="">No preview</option>
            {PREVIEWS.map(f => <option key={f.key} value={f.key}>{f.name}</option>)}
          </select>
          <p className="small muted" aria-live="polite">
            {preview ? `Showing ${preview.name} on this device until midnight. Fireworks and lamps glow best after dark.` : 'See snow, kites, bonfires and the rest on any day. A preview ends at midnight.'}
          </p>
        </div>
      )}
      <p className="small muted">
        The sky follows real time at JIIT Noida, independently of your Light or Dark interface, while festival effects appear by themselves on dates from the{' '}
        <Link href="/calendar">JIIT academic calendar</Link> and the Government of India holiday list. Snow and petals are decoration, not weather. Eid follows the moon, so its day can shift. Weather data by{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
        .
      </p>
    </div>
  );
}
