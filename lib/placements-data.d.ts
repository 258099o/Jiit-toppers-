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

export interface OfficialOfferTier {
  label: string;
  companies: number;
  offers: number;
}

export interface OfficialBatchHighlight {
  graduatingBatchYear: number;
  academicYear: string;
  label: string;
  companiesVisited: number;
  highestPackageLpa: number;
  highestPackageDetail: string;
  secondHighestLpa: number;
  secondHighestDetail: string;
  thirdHighestLpa: number;
  thirdHighestDetail: string;
  averagePackageLpa: number;
  medianPackageLpa: number;
  offerTiers: OfficialOfferTier[];
}

export interface YearlyPlacementTrend {
  academicYear: string;
  graduatingBatchYear: number;
  seasonId: string;
  status: 'OFFICIAL_NIRF' | 'OFFICIAL_TNP' | 'ARCHIVED_TRACKER' | 'LIVE_ONGOING' | 'OFFICIAL_LIVE';
  placementPercentage: number | null;
  placedStudents: number | null;
  totalStudents: number | null;
  averagePackageLpa: number | null;
  medianPackageLpa: number | null;
  highestPackageLpa: number;
  trackerHighestLpa: number | null;
  officialHighestLpa: number | null;
  companiesVisited: number | null;
  totalOffers: number | null;
  topCompany: string;
  sourceLabel: string;
}

export interface PlacementsApiResponse {
  season: PlacementSeason;
  sourceStatus: 'LIVE' | 'SNAPSHOT_FALLBACK';
  officialStatus: 'LIVE' | 'SNAPSHOT_FALLBACK';
  autoSyncIntervalSeconds: number;
  fetchedAt: string;
  data: PlacementSeasonDataset;
  officialBatches: OfficialBatchHighlight[];
  yearlyTrends: YearlyPlacementTrend[];
}

export const OFFICIAL_JIIT_PLACEMENT_URL: string;
export const VERIFIED_OFFICIAL_BATCH_SNAPSHOTS: OfficialBatchHighlight[];
export const HISTORICAL_YEARLY_BASELINES: YearlyPlacementTrend[];
export const VERIFIED_PLACEMENT_SNAPSHOTS: Record<PlacementSeason, PlacementSeasonDataset>;

export function normalizeSeason(rawSeason: unknown): PlacementSeason;

export function parsePackageLpaFromJob(rawPackage: unknown, rawInfo?: unknown): number;

export function normalizePlacementResponse(
  branchStatsPayload: unknown,
  companyWisePayload: unknown,
  rawSeason?: unknown,
): PlacementSeasonDataset;

export function parseOfficialJiitPlacementsHtml(html: string): OfficialBatchHighlight[];

export function buildYearlyTrends(params: {
  liveDatasets?: Partial<Record<PlacementSeason, PlacementSeasonDataset>>;
  histOverview202526?: unknown;
  officialBatches?: OfficialBatchHighlight[];
}): YearlyPlacementTrend[];

export function fetchLivePlacements(
  rawSeason?: unknown,
  fetchImpl?: typeof fetch,
): Promise<PlacementsApiResponse>;
