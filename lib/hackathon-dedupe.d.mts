import type { HackathonItem } from './hackathons';
import type { ValidatedHackathonPayload } from './hackathon-validation';
import type { ModerationStatus } from './hackathon-moderation';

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
