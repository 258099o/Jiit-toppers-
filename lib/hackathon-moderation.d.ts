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

export function normalizeHackathonKeyPart(value: string): string;
export function normalizeEventUrlIdentity(rawUrl: string): string | null;
export function hackathonRequestLockKeys(payload: Pick<ValidatedHackathonPayload, 'title' | 'url'>): string[];
export function isDuplicateHackathon(
  existing: Pick<HackathonItem, 'id' | 'title' | 'organizer' | 'eventStartDate' | 'url'>,
  candidate: Pick<HackathonItem, 'title' | 'organizer' | 'eventStartDate' | 'url'>,
  ignoreId?: string,
): boolean;
export function findDuplicateHackathon<
  T extends Pick<HackathonItem, 'id' | 'title' | 'organizer' | 'eventStartDate' | 'url'> & {
    moderationStatus?: ModerationStatus;
  },
>(records: T[], candidate: Pick<HackathonItem, 'title' | 'organizer' | 'eventStartDate' | 'url'>, ignoreId?: string): T | null;
export function dedupeHackathons<
  T extends Pick<HackathonItem, 'id' | 'title' | 'organizer' | 'eventStartDate' | 'url'>,
>(items: T[]): T[];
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
