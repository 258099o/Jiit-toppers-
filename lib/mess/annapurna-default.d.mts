import type { MealWindow, MessMenuBody } from './mess.mjs';
import type { PublishedMessMenu } from '@/lib/server/mess';

export declare const ANNAPURNA_DEFAULT_TIMES: Record<'breakfast' | 'lunch' | 'snacks' | 'dinner', MealWindow>;
export declare const ANNAPURNA_DEFAULT_MENU: MessMenuBody;
export declare function buildDefaultAnnapurnaRecord(weekStart: string): PublishedMessMenu;
