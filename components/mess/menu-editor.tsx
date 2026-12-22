'use client';

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/interactive';
import { DAY_NAMES, MEALS, MEAL_LABEL, splitItems, type Meal, type MealWindow, type MessMenuBody } from '@/lib/mess/mess.mjs';

export type DraftMenu = { text: Record<number, Record<Meal, string>>; times: Record<Meal, MealWindow> };

const blankDay = (): Record<Meal, string> => ({ breakfast: '', lunch: '', snacks: '', dinner: '' });

export function draftFrom(menu: MessMenuBody | null): DraftMenu {
  const text: DraftMenu['text'] = {};
  for (let day = 1; day <= 7; day += 1) {
    const meals = menu?.days.find(d => d.day === day)?.meals;
    text[day] = meals ? { breakfast: meals.breakfast.join(', '), lunch: meals.lunch.join(', '), snacks: meals.snacks.join(', '), dinner: meals.dinner.join(', ') } : blankDay();
  }
  const times = { breakfast: { start: '', end: '' }, lunch: { start: '', end: '' }, snacks: { start: '', end: '' }, dinner: { start: '', end: '' } } as DraftMenu['times'];
  for (const meal of MEALS) if (menu?.times?.[meal]) times[meal] = { ...menu.times[meal]! };
  return { text, times };
}

/** Turns the draft back into a menu body; days with no items are left out, half-filled times are dropped. */
export function bodyFrom(draft: DraftMenu): MessMenuBody {
  const days = Object.entries(draft.text)
    .map(([day, meals]) => ({ day: Number(day), meals: Object.fromEntries(MEALS.map(meal => [meal, splitItems(meals[meal])])) as Record<Meal, string[]> }))
    .filter(entry => MEALS.some(meal => entry.meals[meal].length > 0));
  const times = Object.fromEntries(MEALS.filter(meal => draft.times[meal].start && draft.times[meal].end).map(meal => [meal, draft.times[meal]]));
  return { days, ...(Object.keys(times).length ? { times } : {}) };
}

/** One day at a time on every screen size: pick a day, type each meal's items. */
export function MenuEditor({ draft, onChange, idPrefix }: { draft: DraftMenu; onChange: (draft: DraftMenu) => void; idPrefix: string }) {
  const [day, setDay] = useState(1);
  const setMeal = (meal: Meal, value: string) => onChange({ ...draft, text: { ...draft.text, [day]: { ...draft.text[day], [meal]: value } } });
  const setTime = (meal: Meal, key: 'start' | 'end', value: string) => onChange({ ...draft, times: { ...draft.times, [meal]: { ...draft.times[meal], [key]: value } } });
  const copyToAll = () => onChange({ ...draft, text: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(d => [d, { ...draft.text[day] }])) });

  return (
    <div className="stack">
      <div className="mess-daypick" role="group" aria-label="Day to edit">
        {DAY_NAMES.map((name, i) => {
          const filled = MEALS.some(meal => draft.text[i + 1][meal].trim());
          return (
            <button key={name} type="button" className={`chip${day === i + 1 ? ' is-active' : ''}`} aria-pressed={day === i + 1} onClick={() => setDay(i + 1)}>
              {name.slice(0, 3)}{filled && <span className="mess-dot" aria-label="has items" />}
            </button>
          );
        })}
      </div>
      <div className="mess-editor">
        {MEALS.map(meal => (
          <label key={meal} className="field">
            <span className="field-label">{MEAL_LABEL[meal]} · {DAY_NAMES[day - 1]}</span>
            <textarea id={`${idPrefix}-${meal}`} className="input" rows={2} value={draft.text[day][meal]} onChange={e => setMeal(meal, e.target.value)} placeholder="Separate items with commas or new lines" />
          </label>
        ))}
      </div>
      <Button size="sm" variant="ghost" onClick={copyToAll} style={{ justifySelf: 'start' }}><Copy size={14} aria-hidden="true" /> Use {DAY_NAMES[day - 1]}&rsquo;s menu for every day</Button>
      <fieldset className="mess-times">
        <legend className="field-label">Serving times <span className="opt">optional, used for &ldquo;serving now&rdquo;</span></legend>
        {MEALS.map(meal => (
          <div key={meal} className="mess-time-row">
            <span>{MEAL_LABEL[meal]}</span>
            <input className="input" type="time" aria-label={`${MEAL_LABEL[meal]} starts`} value={draft.times[meal].start} onChange={e => setTime(meal, 'start', e.target.value)} />
            <span aria-hidden="true">to</span>
            <input className="input" type="time" aria-label={`${MEAL_LABEL[meal]} ends`} value={draft.times[meal].end} onChange={e => setTime(meal, 'end', e.target.value)} />
          </div>
        ))}
      </fieldset>
    </div>
  );
}
