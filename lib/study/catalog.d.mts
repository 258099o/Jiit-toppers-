export type LinkKind = 'NOTE' | 'PYQ' | 'ASSIGNMENT' | 'TUTORIAL' | 'LAB' | 'BOOK' | 'CHEAT_SHEET' | 'OTHER';
export type CatalogLink = { title: string; url: string; kind: LinkKind; credit?: string };
export type CatalogSubject = { semester: number; code: string; name: string; branches?: string[]; credits?: number; links?: CatalogLink[] };
export type SemesterSubject<U> = { key: string; code: string | null; name: string; branches: string[]; credits: number | null; links: CatalogLink[]; uploads: U[] };

export declare const STUDY_CATALOG: CatalogSubject[];
export declare const SEMESTERS: number[];
export declare const LINK_KINDS: LinkKind[];
export declare const KIND_LABEL: Record<LinkKind, string>;
export declare function isDriveLink(value: string): boolean;
export declare function subjectKey(name: string): string;
export declare function catalogProblems(catalog?: CatalogSubject[]): string[];
export declare function subjectsFor<U extends { semester: number; subjectName: string }>(semester: number, uploads?: U[], catalog?: CatalogSubject[], branch?: string | null): SemesterSubject<U>[];
export declare function publicCode(code: string | null | undefined): string | null;
