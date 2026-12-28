import type { PortalSession } from './protocol.mjs';
export declare const PORTAL_HOME_URL: string;
export declare const HANDOFF_PARAM: string;
export declare function parseHandoff(hash: string | null | undefined): PortalSession | null;
/** True when a session belongs to someone other than the student whose data is on this device. */
export declare function isAnotherStudent(record: { enrollmentNo?: string } | null, session: Pick<PortalSession, 'enrollmentNo'>): boolean;
export declare function bookmarkletFor(origin: string): string;
