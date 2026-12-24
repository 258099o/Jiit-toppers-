import type { HackathonLevel, HackathonMode, HackathonScope } from './hackathons';

export interface ClassifyHackathonInput {
  title?: string | null;
  organizer?: string | null;
  description?: string | null;
  venue?: string | null;
  location?: string | null;
  city?: string | null;
  state?: string | null;
  mode?: string | null;
  prizePool?: string | null;
  tracks?: string[] | null;
  tags?: string[] | null;
  participantsCount?: number | null;
}

export interface HackathonClassification {
  level: HackathonLevel;
  mode: HackathonMode;
  scope: HackathonScope;
  city: string;
  state: string;
  tracks: string[];
}

export function extractTracks(input: ClassifyHackathonInput): string[];
export function inferCityAndState(input: ClassifyHackathonInput): { city: string; state: string };
export function classifyHackathon(input: ClassifyHackathonInput): HackathonClassification;
