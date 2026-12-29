import type { VaultExam, VaultKind } from './classify.mjs';
export type VaultItem = {
  id: string;
  source: 'drive' | 'catalogue' | 'student';
  title: string;
  kind: VaultKind;
  subject: string | null;
  subjectSlug: string;
  code: string | null;
  semester: number | null;
  campus: string | null;
  branches: string[];
  year: number | null;
  exam: VaultExam | null;
  addedAt: number;
  size: number | null;
  mime: string | null;
  credit: string | null;
  /** Where it opens: a Google Drive link, or this site's own file address. */
  href: string;
  /** Set when the file can be saved directly. */
  download: string | null;
  helpful: number;
};
export type VaultSort = 'relevant' | 'newest' | 'helpful' | 'name' | 'year';
export type VaultParams = {
  q?: string; campus?: string; branch?: string; semester?: number; subject?: string; kind?: string; year?: number; exam?: string;
  sort?: string; page?: number; pageSize?: number; ids?: string[];
};
export type VaultFacets = {
  campus: Record<string, number>; branch: Record<string, number>; semester: Record<string, number>; kind: Record<string, number>; year: Record<string, number>; exam: Record<string, number>;
  subjects: { slug: string; name: string; code: string | null; count: number }[];
};
export type VaultResult = { items: VaultItem[]; total: number; page: number; pages: number; sort: VaultSort; facets: VaultFacets };
export type SubjectShelf = { slug: string; name: string; code: string | null; semesters: number[]; branches: string[]; total: number; groups: { kind: VaultKind; items: VaultItem[] }[] };
export type SubjectCard = { slug: string; name: string; code: string | null; semesters: number[]; /** Empty when it is for every branch, or not known. */ branches: string[]; total: number; kinds: Partial<Record<VaultKind, number>> };
export declare function subjectCards(items: VaultItem[]): SubjectCard[];
export declare function findSubjects(cards: SubjectCard[], options?: { semester?: number | null; branch?: string | null; q?: string }): SubjectCard[];
export declare const SORTS: VaultSort[];
export declare function subjectSlug(name: string | null | undefined): string;
export declare function acronym(name: string | null | undefined): string;
export declare function queryVault(items: VaultItem[], params?: VaultParams): VaultResult;
export declare function subjectShelf(items: VaultItem[], slug: string): SubjectShelf | null;
export declare function recommend(items: VaultItem[], options: { semester: number | null; branch?: string | null; opened?: string[]; limit?: number }): VaultItem[];
export declare function subjectTag(slug: string): string;
export declare function isAboutSubject(label: string | null | undefined, subject: { name: string; code: string | null }): boolean;
export declare function newFiles(items: VaultItem[], options: { semester: number; branch?: string | null; now?: number; days?: number; limit?: number }): VaultItem[];
