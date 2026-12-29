type FileLike = { name: string; size: number };
export declare const RESOURCE_CATEGORIES: [value: string, label: string][];
export declare const MAX_FILES: number;
export declare const MAX_FILE_BYTES: number;
export declare function isDriveLink(value: string): boolean;
export declare function shareFormErrors(form: { subject: string; links: { title: string; url: string }[]; files: FileLike[] }): Record<string, string>;
export declare function fileProblem(files: FileLike[]): string | null;
export declare function shareMessage(code: string): string | null;
