import type { VaultKind } from './classify.mjs';
export declare const SUBJECT_SECTIONS: readonly VaultKind[];
export declare function subjectSections(groups: ReadonlyArray<{ kind: VaultKind; items: readonly unknown[] }>): Array<{ kind: VaultKind; count: number }>;
