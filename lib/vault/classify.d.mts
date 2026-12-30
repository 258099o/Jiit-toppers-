export type VaultKind = 'NOTE' | 'SLIDES' | 'ASSIGNMENT' | 'TUTORIAL' | 'PYQ' | 'LAB' | 'IMPORTANT' | 'BOOK' | 'SYLLABUS' | 'CHEAT_SHEET' | 'OTHER';
export type VaultExam = 'T1' | 'T2' | 'T3' | 'MIDTERM' | 'END_SEM' | 'QUIZ';
export type Classification = {
  campus: string | null;
  branches: string[];
  semester: number | null;
  subject: string | null;
  code: string | null;
  kind: VaultKind;
  exam: VaultExam | null;
  year: number | null;
  /** Semester, subject and type were all found, so it can be listed without a manual check. */
  complete: boolean;
};
export declare const VAULT_KINDS: readonly VaultKind[];
export declare const VAULT_KIND_LABEL: Record<VaultKind, string>;
export declare const VAULT_EXAMS: readonly VaultExam[];
export declare function examIn(title: string): VaultExam | null;
export declare const EXAM_LABEL: Record<VaultExam, string>;
export declare function classifyFile(folders: string[], fileName: string, mimeType?: string): Classification;
