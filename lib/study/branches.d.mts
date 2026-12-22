export type BranchInfo = { readonly code: string; readonly short: string; readonly name: string };
export declare const BRANCHES: readonly BranchInfo[];
export declare const BRANCH_CODES: string[];
export declare function branchByCode(code: string | null | undefined): BranchInfo | null;
