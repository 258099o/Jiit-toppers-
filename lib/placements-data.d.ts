export type PlacementSeason = '202627' | '202526';

export interface BranchPlacementStat {
  branch: string;
  totalStudents: number;
  placedStudents: number;
  placementPercentage: number;
  totalOffers: number;
  companies: number;
  packagesDisclosed: number;
  averagePackageLpa: number;
  medianPackageLpa: number;
  highestPackageLpa: number;
}

export interface PackageBandStat {
  band: string;
  students: number;
}

export interface OfferTimelinePoint {
  label: string;
  offers: number;
  students: number;
}

export interface CompanyPlacementStat {
  company: string;
  placedStudents: number;
  highestPackageLpa: number;
  role: string;
  lastPlacedAt: string;
}

export interface PlacementSeasonDataset {
  season: PlacementSeason;
  seasonLabel: string;
  graduatingBatch: string;
  generatedAt: string;
  sourceUrl: string;
  studentsDirectoryUrl: string;
  officialUrl: string;
  overview: {
    totalStudents: number;
    placedStudents: number;
    placementPercentage: number;
    totalOffers: number;
    companiesHiring: number;
    totalCompaniesFeed: number;
    packagesDisclosed: number;
    averagePackageLpa: number;
    medianPackageLpa: number;
    highestPackageLpa: number;
    topCompanyName: string;
  };
  branches: BranchPlacementStat[];
  packageBands: PackageBandStat[];
  timeline: OfferTimelinePoint[];
  topByPackage: CompanyPlacementStat[];
  topByHires: CompanyPlacementStat[];
}

export interface PlacementsApiResponse {
  season: PlacementSeason;
  sourceStatus: 'LIVE' | 'SNAPSHOT_FALLBACK';
  fetchedAt: string;
  data: PlacementSeasonDataset;
}

export const VERIFIED_PLACEMENT_SNAPSHOTS: Record<PlacementSeason, PlacementSeasonDataset>;

export function normalizeSeason(rawSeason: unknown): PlacementSeason;

export function parsePackageLpaFromJob(rawPackage: unknown, rawInfo?: unknown): number;

export function normalizePlacementResponse(
  branchStatsPayload: unknown,
  companyWisePayload: unknown,
  rawSeason?: unknown,
): PlacementSeasonDataset;

export function fetchLivePlacements(
  rawSeason?: unknown,
  fetchImpl?: typeof fetch,
): Promise<PlacementsApiResponse>;
