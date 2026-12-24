export type HackathonLevel = 'NATIONAL' | 'COLLEGE' | 'REGIONAL' | 'CORPORATE';
export type HackathonMode = 'OFFLINE' | 'ONLINE' | 'HYBRID';
export type HackathonScope = 'NEAR_COLLEGE' | 'OTHER_CITY' | 'ONLINE_NATIONAL';
export type ParticipationStatus =
  | 'EXPLORING'
  | 'SHORTLISTED'
  | 'FORMING_TEAM'
  | 'REGISTERED'
  | 'SUBMITTED';

export interface HackathonItem {
  id: string;
  title: string;
  organizer: string;
  level: HackathonLevel;
  mode: HackathonMode;
  scope: HackathonScope;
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
  status: ParticipationStatus;
  pinned: boolean;
  teamCurrentCount: number;
  lookingForRoles: string[];
  notes: string;
  isCustom: boolean;
  sourceKind?: 'CURATED' | 'STUDENT_REQUEST' | 'SYSTEM_REQUEST';
  urlCheckStatus?: string;
  submittedByName?: string;
}

export interface StudentLocationPrefs {
  campus: 'Sector 62' | 'Sector 128';
  preferredCity: string;
}

export type LocationTab =
  | 'ALL'
  | 'NEAR_COLLEGE'
  | 'MY_CITY'
  | 'OTHER_CITIES'
  | 'ONLINE_NATIONAL'
  | 'SHORTLISTED';

export interface HackathonFilters {
  tab: LocationTab;
  query: string;
  level: HackathonLevel | 'ALL';
  mode: HackathonMode | 'ALL';
  status: ParticipationStatus | 'ALL';
  cityFilter: string;
  onlyOpenDeadlines: boolean;
}

export interface HackathonTabCounts {
  ALL: number;
  NEAR_COLLEGE: number;
  MY_CITY: number;
  OTHER_CITIES: number;
  ONLINE_NATIONAL: number;
  SHORTLISTED: number;
}

export const DEFAULT_LOCATION_PREFS: StudentLocationPrefs = {
  campus: 'Sector 62',
  preferredCity: 'Noida',
};

export const DEFAULT_HACKATHON_FILTERS: HackathonFilters = {
  tab: 'ALL',
  query: '',
  level: 'ALL',
  mode: 'ALL',
  status: 'ALL',
  cityFilter: '',
  onlyOpenDeadlines: false,
};

export const NCR_CITIES: Set<string>;
export const LEGACY_SAMPLE_HACKATHON_IDS: string[];

export function normalizeCity(value: string): string;
export function isNearCollege(item: HackathonItem): boolean;
export function isNationalCategory(item: HackathonItem): boolean;
export function matchesPreferredCity(item: HackathonItem, preferredCity: string): boolean;
export function matchesCityQuery(item: HackathonItem, cityQuery: string): boolean;
export function isOtherCity(item: HackathonItem, preferredCity: string): boolean;
export function daysUntilDate(isoDate: string, now?: Date): number | null;
export function filterHackathons(
  items: HackathonItem[],
  filters: HackathonFilters,
  prefs: StudentLocationPrefs,
  now?: Date,
): HackathonItem[];
export function getTabCounts(
  items: HackathonItem[],
  filters: HackathonFilters,
  prefs: StudentLocationPrefs,
  now?: Date,
): HackathonTabCounts;
export function sortHackathons(items: HackathonItem[]): HackathonItem[];
export function buildTeamInviteText(item: HackathonItem, campus: string): string;
