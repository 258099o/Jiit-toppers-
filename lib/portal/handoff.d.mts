import type { PortalSession } from './protocol.mjs';
export declare const PORTAL_HOME_URL: string;
export declare const HANDOFF_PARAM: string;
export declare function parseHandoff(hash: string | null | undefined): PortalSession | null;
export declare function bookmarkletFor(origin: string): string;
