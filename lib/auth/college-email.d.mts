export declare const DEFAULT_COLLEGE_DOMAINS: string[];
export declare function parseDomains(value: string | null | undefined): string[];
export declare function emailDomain(email: string | null | undefined): string | null;
export declare function isCollegeEmail(email: string | null | undefined, domains?: string[]): boolean;
