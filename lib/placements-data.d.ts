export interface OfferTier { label: string; companies: number; offers: number }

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
  offerTiers: OfferTier[];
}

export interface YearlyPlacementTrend {
  academicYear: string;
  graduatingBatchYear: number;
  seasonId: string;
  status: 'OFFICIAL_NIRF' | 'OFFICIAL_TNP';
  placementPercentage: number | null;
  placedStudents: number | null;
  totalStudents: number | null;
  averagePackageLpa: number | null;
  medianPackageLpa: number | null;
  highestPackageLpa: number | null;
  officialHighestLpa: number | null;
  companiesVisited: number | null;
  totalOffers: number | null;
  topCompany: string;
  sourceLabel: string;
}

export interface PlacementsApiResponse {
  officialStatus: 'LIVE' | 'SNAPSHOT_FALLBACK';
  fetchedAt: string;
  officialUrl: string;
  officialBatches: OfficialBatchHighlight[];
  yearlyTrends: YearlyPlacementTrend[];
}

export const OFFICIAL_JIIT_PLACEMENT_URL: string;
export const VERIFIED_OFFICIAL_BATCH_SNAPSHOTS: OfficialBatchHighlight[];
export const HISTORICAL_YEARLY_BASELINES: YearlyPlacementTrend[];
export function parseOfficialJiitPlacementsHtml(html: string): OfficialBatchHighlight[];
export function buildYearlyTrends(input?: { officialBatches?: OfficialBatchHighlight[] }): YearlyPlacementTrend[];
export function fetchOfficialPlacements(fetchImpl?: typeof fetch): Promise<PlacementsApiResponse>;
