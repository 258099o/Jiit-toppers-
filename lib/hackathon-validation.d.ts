export type HackathonValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; error: string };

export interface ValidatedHackathonPayload {
  title: string;
  organizer: string;
  level: 'NATIONAL' | 'COLLEGE' | 'REGIONAL' | 'CORPORATE';
  mode: 'OFFLINE' | 'ONLINE' | 'HYBRID';
  scope: 'NEAR_COLLEGE' | 'OTHER_CITY' | 'ONLINE_NATIONAL';
  city: string;
  state: string;
  venue: string;
  registrationDeadline: string;
  eventStartDate: string;
  eventEndDate: string;
  teamMin: number;
  teamMax: number;
  prizePool: string;
  tracks: string[];
  url: string;
  description: string;
  notes: string;
  submittedByName: string;
}

export function getTodayIsoDate(now?: Date): string;
export function isValidIsoDate(isoDate: string): boolean;
export function isCompletedHackathon(eventEndDate: string, now?: Date): boolean;
export function hasControlChars(value: string): boolean;
export function validateOfficialHackathonUrl(
  rawUrl: string,
): { ok: true; url: string; hostname: string } | { ok: false; code: string; error: string };
export function validateHackathonSubmission(
  payload: unknown,
  now?: Date,
  options?: { allowCompleted?: boolean },
): HackathonValidationResult<ValidatedHackathonPayload>;
