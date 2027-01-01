import type { HackathonItem } from './hackathons';
import type { ValidatedHackathonPayload } from './hackathon-validation';

export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type HackathonSourceKind = 'CURATED' | 'STUDENT_REQUEST' | 'SYSTEM_REQUEST';

export interface StoredHackathonRecord extends HackathonItem {
  moderationStatus: ModerationStatus;
  sourceKind: HackathonSourceKind;
  urlCheckStatus: string;
  submittedByName: string;
  submittedByEmail?: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export { normalizeHackathonKeyPart, normalizeEventUrlIdentity, hackathonRequestLockKeys, isDuplicateHackathon, findDuplicateHackathon, dedupeHackathons } from './hackathon-dedupe.mjs';
export function buildSeedStoreRecords(now?: Date, items?: import('./hackathons').HackathonItem[]): StoredHackathonRecord[];
export function purgeCompletedRecords(
  records: StoredHackathonRecord[],
  now?: Date,
): { active: StoredHackathonRecord[]; purgedCount: number; purgedIds: string[] };
export function createPendingHackathonRecord(
  payload: ValidatedHackathonPayload,
  meta: {
    sourceKind: 'STUDENT_REQUEST' | 'SYSTEM_REQUEST';
    urlCheckStatus: string;
    submittedByEmail?: string | null;
    now?: Date;
    id?: string;
  },
): StoredHackathonRecord;
export function applyAdminReviewAction(
  records: StoredHackathonRecord[],
  id: string,
  input: {
    action: 'APPROVE' | 'REJECT' | 'UPDATE';
    updates?: ValidatedHackathonPayload;
    urlCheckStatus?: string;
    rejectionReason?: string;
    now?: Date;
  },
):
  | { ok: true; records: StoredHackathonRecord[]; record: StoredHackathonRecord }
  | { ok: false; code: string; error: string };
export function deleteHackathonRecord(
  records: StoredHackathonRecord[],
  id: string,
):
  | { ok: true; records: StoredHackathonRecord[]; deleted: StoredHackathonRecord }
  | { ok: false; code: string; error: string };
export function toPublicHackathonView(record: StoredHackathonRecord): HackathonItem & {
  moderationStatus: 'APPROVED';
  sourceKind: HackathonSourceKind;
  urlCheckStatus: string;
  submittedByName: string;
};
