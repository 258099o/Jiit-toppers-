export declare function cleanPersonName(raw: unknown): string;
export declare function semesterFromPortal(value: unknown): number | null;
export declare function enrollmentFromEmail(email: string | null | undefined, domains?: string[]): string | null;
export declare function plannerWithPortalResults(existingJson: string | null, grades: Array<{ semester: number; sgpa: number | null; credits: number | null }>, slots?: number): string | null;
