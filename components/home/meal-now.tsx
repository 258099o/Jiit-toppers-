'use client';

import Link from 'next/link';
import { UtensilsCrossed } from 'lucide-react';
import { useNow } from '@/components/timetable/use-timetable';
import { mealNow, mealsFor } from '@/lib/mess/mess.mjs';
import type { MessMenuBody } from '@/lib/mess/mess.mjs';

const NAME = { breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Snacks', dinner: 'Dinner' } as const;
const t12 = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };

/** What the mess is serving now, or next, from the published menu. */
export function MealNow({ menus }: { menus: Array<{ mess: string; menu: MessMenuBody }> | null }) {
  const now = useNow();
  const first = menus?.[0];
  if (!now || !first) return null;
  const at = mealNow(first.menu, now);
  const meal = at.current?.meal ?? at.next?.meal ?? null;
  if (!meal) return null;
  const day = at.current ? at.day : at.next!.day;
  const items = mealsFor(first.menu, day)?.[meal] ?? [];
  return (
    <Link href="/mess" className="around-item">
      <UtensilsCrossed size={16} aria-hidden="true" />
      <span>
        <strong>{at.current ? `${NAME[meal]} now, until ${t12(at.current.end)}` : `${NAME[meal]} ${at.next!.dayOffset ? 'tomorrow' : ''} at ${t12(at.next!.start)}`.replace('  ', ' ')}</strong>
        {items.length > 0 && <span className="small muted">{items.slice(0, 4).join(', ')}{items.length > 4 ? '…' : ''}</span>}
      </span>
    </Link>
  );
}
