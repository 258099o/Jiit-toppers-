import type { VaultExam } from './classify.mjs';
import type { VaultSort } from './query.mjs';
export type PaperFilters = { q?: string; subject?: string; semester?: number; year?: number; exam?: VaultExam; sort?: VaultSort; page?: number };
export declare function readPaperFilters(params?: Record<string, string | string[] | undefined>): PaperFilters;
export declare function papersHref(filters?: PaperFilters): string;
