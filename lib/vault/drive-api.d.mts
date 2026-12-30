export type DriveEntry = { id: string; name: string; mimeType: string; folder: boolean; size: number | null; created: string | null; modified: string | null; isPublic: boolean; canDownload: boolean };
type Options = { fetcher?: typeof fetch; retries?: number; pause?: (ms: number) => Promise<void> };
export declare const DRIVE_SCOPE: string;
export declare const FOLDER_MIME: string;
export declare function isDriveId(value: unknown): value is string;
export declare class DriveError extends Error { constructor(code: string, status?: number); code: string; status: number }
export declare function listFolder(token: string, folderId: string, options?: Options & { pageToken?: string | null; foldersOnly?: boolean }): Promise<{ entries: DriveEntry[]; next: string | null }>;
export declare function listSharedFolders(token: string, options?: Options): Promise<DriveEntry[]>;
export declare function getEntry(token: string, id: string, options?: Options): Promise<DriveEntry | null>;
export declare function accountEmail(token: string, options?: Options): Promise<string>;
export declare function isGoogleDocument(mimeType: string): boolean;
export declare function isStudyFile(entry: DriveEntry): boolean;
export declare function openFile(token: string, id: string, mimeType: string, options?: { range?: string | null; fetcher?: typeof fetch }): Promise<Response>;
