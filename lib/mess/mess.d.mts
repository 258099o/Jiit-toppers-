import type { z } from 'zod';

export type Meal = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type MealWindow = { start: string; end: string };
export type MessDay = { day: number; meals: Record<Meal, string[]> };
export type MessMenuInput = z.input<typeof messMenuSchema>;
export type MessMenuData = z.output<typeof messMenuSchema>;
/** The part of a menu stored in the `menu` JSON column. */
export type MessMenuBody = { days: MessDay[]; times?: Partial<Record<Meal, MealWindow | null>> };

export declare const MEALS: readonly Meal[];
export declare const MEAL_LABEL: Record<Meal, string>;
export declare const DAY_NAMES: readonly string[];
export declare const messMenuSchema: z.ZodType<{
  mess: string;
  weekStart: string;
  days: MessDay[];
  times?: Partial<Record<Meal, MealWindow | null | undefined>>;
  notes: string | null;
  sourceLabel: string | null;
  sourceUrl: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
}, unknown>;

export declare function istNow(date?: Date): { ymd: string; day: number; minute: number };
export declare function weekStartOf(date?: Date): string;
export declare function splitItems(text: string): string[];
export declare function mealsFor(menu: MessMenuBody, day: number): Record<Meal, string[]> | null;
export declare function mealNow(menu: MessMenuBody, date?: Date): {
  day: number;
  current: { meal: Meal; end: string } | null;
  next: { meal: Meal; day: number; dayOffset: number; inMinutes: number; start: string } | null;
};
