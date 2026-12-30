import type { DriveEntry } from './drive-api.mjs';
export type CrawlCursor = { queue: { id: string; path: string[]; pageToken?: string }[]; seen: string[]; files: number };
export type CrawledFile = DriveEntry & { path: string[] };
export declare const MAX_DEPTH: number;
export declare const MAX_FOLDERS: number;
export declare function startCursor(folderId: string): CrawlCursor;
export declare function crawl(cursor: CrawlCursor, options: {
  list: (folderId: string, pageToken: string | null) => Promise<{ entries: DriveEntry[]; next: string | null }>;
  save: (files: CrawledFile[]) => Promise<void>;
  checkpoint: (cursor: CrawlCursor) => Promise<void>;
  deadline: number; now?: () => number; parallel?: number;
}): Promise<{ done: boolean; cursor: CrawlCursor }>;
