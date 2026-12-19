const VALID_SEASONS = new Set(['202627', '202526']);

const DUCKDNS_ORIGIN = 'https://jiitplacements.duckdns.org';
export const OFFICIAL_JIIT_PLACEMENT_URL =
  'https://www.jiit.ac.in/existing-student/training-and-placement/students-placement';

/**
 * Verified baseline official JIIT Placement Highlights snapshots (from jiit.ac.in).
 * Used strictly when jiit.ac.in cannot be reached at runtime; superseded automatically by
 * live HTML parsing of OFFICIAL_JIIT_PLACEMENT_URL whenever reachable.
 */
export const VERIFIED_OFFICIAL_BATCH_SNAPSHOTS = [
  {
    graduatingBatchYear: 2027,
    academicYear: '2026-27',
    label: 'Graduating Batch 2027',
    companiesVisited: 202,
    highestPackageLpa: 62.83,
    highestPackageDetail: 'Highest Package by Google (3 Offers)',
    secondHighestLpa: 56.0,
    secondHighestDetail: '2nd Highest Package by Zomato (2 Offer)',
    thirdHighestLpa: 46.38,
    thirdHighestDetail: '3rd Highest Package by Amazon (17 Offers)',
    averagePackageLpa: 10.62,
    medianPackageLpa: 8.0,
    offerTiers: [
      { label: 'Rs. 13.00 to Rs. 46.37 Lacs', companies: 28, offers: 108 },
      { label: 'Upto Rs. 12.99 Lacs', companies: 75, offers: 496 },
    ],
  },
  {
    graduatingBatchYear: 2026,
    academicYear: '2025-26',
    label: 'Graduating Batch 2026',
    companiesVisited: 494,
    highestPackageLpa: 94.25,
    highestPackageDetail: 'Highest Package by LinkedIn (2 Offers)',
    secondHighestLpa: 69.18,
    secondHighestDetail: '2nd Highest Package by Pure Storage (1 Offer)',
    thirdHighestLpa: 65.21,
    thirdHighestDetail: '3rd Highest Package by Atlassian (1 Offer)',
    averagePackageLpa: 11.75,
    medianPackageLpa: 7.01,
    offerTiers: [
      { label: 'Rs. 13.00 to Rs. 65.20 Lacs', companies: 53, offers: 194 },
      { label: 'Upto Rs. 12.99 Lacs', companies: 264, offers: 847 },
    ],
  },
];

/**
 * Verified multi-year NIRF / official JIIT historical benchmarks (UG B.Tech cycles)
 * prior to live DuckDNS tracker seasons.
 */
export const HISTORICAL_YEARLY_BASELINES = [
  {
    academicYear: '2021-22',
    graduatingBatchYear: 2022,
    seasonId: '202122',
    status: 'OFFICIAL_NIRF',
    placementPercentage: 91.22,
    placedStudents: 779,
    totalStudents: 854,
    averagePackageLpa: null,
    medianPackageLpa: 7.6,
    highestPackageLpa: 115.0,
    trackerHighestLpa: null,
    officialHighestLpa: 115.0,
    companiesVisited: null,
    totalOffers: null,
    topCompany: 'Amazon (1.15 Cr cycle peak)',
    sourceLabel: 'NIRF 2023 UG Report',
  },
  {
    academicYear: '2022-23',
    graduatingBatchYear: 2023,
    seasonId: '202223',
    status: 'OFFICIAL_NIRF',
    placementPercentage: 82.89,
    placedStudents: 751,
    totalStudents: 906,
    averagePackageLpa: null,
    medianPackageLpa: 8.5,
    highestPackageLpa: 82.89,
    trackerHighestLpa: null,
    officialHighestLpa: 82.89,
    companiesVisited: null,
    totalOffers: null,
    topCompany: 'Atlassian (₹82.89 LPA)',
    sourceLabel: 'NIRF 2024 UG Report',
  },
  {
    academicYear: '2023-24',
    graduatingBatchYear: 2024,
    seasonId: '202324',
    status: 'OFFICIAL_NIRF',
    placementPercentage: 84.26,
    placedStudents: 739,
    totalStudents: 877,
    averagePackageLpa: null,
    medianPackageLpa: 6.5,
    highestPackageLpa: 60.71,
    trackerHighestLpa: null,
    officialHighestLpa: 60.71,
    companiesVisited: null,
    totalOffers: null,
    topCompany: 'LinkedIn (₹60.71 LPA)',
    sourceLabel: 'NIRF 2025 UG Report',
  },
  {
    academicYear: '2024-25',
    graduatingBatchYear: 2025,
    seasonId: '202425',
    status: 'OFFICIAL_TNP',
    placementPercentage: null,
    placedStudents: null,
    totalStudents: null,
    averagePackageLpa: null,
    medianPackageLpa: null,
    highestPackageLpa: 62.0,
    trackerHighestLpa: null,
    officialHighestLpa: 62.0,
    companiesVisited: 175,
    totalOffers: null,
    topCompany: 'Atlassian (₹62.00 LPA)',
    sourceLabel: 'Official JIIT T&P Record',
  },
];

/**
 * Verified baseline aggregate snapshots captured from jiitplacements.duckdns.org
 * (used strictly as offline/timeout fallback when live fetch cannot reach DuckDNS).
 * Contains aggregate branch, band, timeline, and company statistics only (zero student PII).
 */
export const VERIFIED_PLACEMENT_SNAPSHOTS = {
  '202627': {
    season: '202627',
    seasonLabel: '2026-27 Live',
    graduatingBatch: 'Batch 2026-27',
    generatedAt: '2026-12-19T11:44:04.000Z',
    sourceUrl: `${DUCKDNS_ORIGIN}/analytics`,
    studentsDirectoryUrl: `${DUCKDNS_ORIGIN}/students`,
    officialUrl: 'https://www.jiit.ac.in/existing-student/training-and-placement/students-placement',
    overview: {
      totalStudents: 1322,
      placedStudents: 553,
      placementPercentage: 41.83,
      totalOffers: 656,
      companiesHiring: 70,
      totalCompaniesFeed: 145,
      packagesDisclosed: 353,
      averagePackageLpa: 9.43,
      medianPackageLpa: 8,
      highestPackageLpa: 56,
      topCompanyName: 'Zomato',
    },
    branches: [
      { branch: 'CSE', totalStudents: 709, placedStudents: 360, placementPercentage: 50.78, totalOffers: 429, companies: 65, packagesDisclosed: 242, averagePackageLpa: 9.8, medianPackageLpa: 8, highestPackageLpa: 56 },
      { branch: 'ECE', totalStudents: 325, placedStudents: 97, placementPercentage: 29.85, totalOffers: 109, companies: 30, packagesDisclosed: 53, averagePackageLpa: 7.8, medianPackageLpa: 6, highestPackageLpa: 24 },
      { branch: 'IT', totalStudents: 62, placedStudents: 40, placementPercentage: 64.52, totalOffers: 53, companies: 18, packagesDisclosed: 31, averagePackageLpa: 8.26, medianPackageLpa: 6, highestPackageLpa: 24 },
      { branch: 'Intg. MTech', totalStudents: 57, placedStudents: 23, placementPercentage: 40.35, totalOffers: 27, companies: 14, packagesDisclosed: 15, averagePackageLpa: 14.06, medianPackageLpa: 8.26, highestPackageLpa: 46.38 },
      { branch: 'BT', totalStudents: 55, placedStudents: 12, placementPercentage: 21.82, totalOffers: 13, companies: 6, packagesDisclosed: 4, averagePackageLpa: 5.15, medianPackageLpa: 5.5, highestPackageLpa: 6 },
      { branch: 'EC-ACT', totalStudents: 52, placedStudents: 11, placementPercentage: 21.15, totalOffers: 15, companies: 11, packagesDisclosed: 7, averagePackageLpa: 6.75, medianPackageLpa: 6, highestPackageLpa: 15 },
      { branch: 'EE-VLSI', totalStudents: 62, placedStudents: 10, placementPercentage: 16.13, totalOffers: 10, companies: 6, packagesDisclosed: 1, averagePackageLpa: 9.1, medianPackageLpa: 9.1, highestPackageLpa: 9.1 },
    ],
    packageBands: [
      { band: 'Upto 5.99 LPA', students: 119 },
      { band: '6.00 – 12.99 LPA', students: 159 },
      { band: '13.00+ LPA', students: 75 },
      { band: 'Not disclosed', students: 200 },
    ],
    timeline: [
      { label: 'Aug 25', offers: 18, students: 16 },
      { label: 'Oct 25', offers: 24, students: 22 },
      { label: 'Dec 25', offers: 29, students: 26 },
      { label: 'Aug 26', offers: 64, students: 58 },
      { label: 'Sep 26', offers: 172, students: 154 },
      { label: 'Oct 26', offers: 92, students: 79 },
      { label: 'Nov 26', offers: 134, students: 127 },
      { label: 'Dec 26', offers: 123, students: 109 },
    ],
    topByPackage: [
      { company: 'Zomato', highestPackageLpa: 56, placedStudents: 2, role: 'SDE', lastPlacedAt: '2026-10-12' },
      { company: 'Amazon', highestPackageLpa: 46.38, placedStudents: 41, role: 'SDE / Intern', lastPlacedAt: '2026-12-16' },
      { company: 'Uber', highestPackageLpa: 39, placedStudents: 2, role: 'Software Engineer', lastPlacedAt: '2026-11-08' },
      { company: 'Scaler AI Labs', highestPackageLpa: 30, placedStudents: 4, role: 'AI Software Engineer', lastPlacedAt: '2026-11-18' },
      { company: 'Cisco (Code with Cisco)', highestPackageLpa: 27.17, placedStudents: 1, role: 'Software Engineer', lastPlacedAt: '2026-10-22' },
      { company: 'Vinsol Stadium', highestPackageLpa: 27, placedStudents: 12, role: 'Product Engineer', lastPlacedAt: '2026-11-29' },
      { company: 'JUSPAY', highestPackageLpa: 27, placedStudents: 2, role: 'FP Engineer', lastPlacedAt: '2026-11-12' },
      { company: 'PlaySimple Games', highestPackageLpa: 24, placedStudents: 8, role: 'Software Engineer', lastPlacedAt: '2026-11-25' },
      { company: 'Fundwave', highestPackageLpa: 22, placedStudents: 2, role: 'Product Developer', lastPlacedAt: '2026-11-04' },
      { company: 'Infosys', highestPackageLpa: 21, placedStudents: 229, role: 'Specialist Programmer / SE', lastPlacedAt: '2026-12-10' },
    ],
    topByHires: [
      { company: 'Infosys', placedStudents: 229, highestPackageLpa: 21, role: 'SP / DSE / SE', lastPlacedAt: '2026-12-10' },
      { company: 'Accenture', placedStudents: 77, highestPackageLpa: 6.5, role: 'ASE / AASE', lastPlacedAt: '2026-12-16' },
      { company: 'Cognizant', placedStudents: 54, highestPackageLpa: 6.75, role: 'GenC / GenC Pro', lastPlacedAt: '2026-12-02' },
      { company: 'Amazon', placedStudents: 41, highestPackageLpa: 46.38, role: 'SDE / Intern', lastPlacedAt: '2026-12-16' },
      { company: 'Imarticus Learning', placedStudents: 35, highestPackageLpa: 6, role: 'Analyst / Tech', lastPlacedAt: '2026-11-20' },
      { company: 'Procol', placedStudents: 30, highestPackageLpa: 12, role: 'Software Engineer', lastPlacedAt: '2026-11-14' },
      { company: 'STMicroelectronics', placedStudents: 23, highestPackageLpa: 14, role: 'VLSI / Embedded', lastPlacedAt: '2026-12-09' },
      { company: 'SquadStack', placedStudents: 21, highestPackageLpa: 14, role: 'Software Engineer', lastPlacedAt: '2026-12-17' },
    ],
  },
  '202526': {
    season: '202526',
    seasonLabel: '2025-26 Archived',
    graduatingBatch: 'Batch 2025-26',
    generatedAt: '2026-08-31T00:00:00.000Z',
    sourceUrl: `${DUCKDNS_ORIGIN}/analytics`,
    studentsDirectoryUrl: `${DUCKDNS_ORIGIN}/students`,
    officialUrl: 'https://www.jiit.ac.in/existing-student/training-and-placement/students-placement',
    overview: {
      totalStudents: 1149,
      placedStudents: 734,
      placementPercentage: 63.88,
      totalOffers: 946,
      companiesHiring: 155,
      totalCompaniesFeed: 165,
      packagesDisclosed: 734,
      averagePackageLpa: 11.38,
      medianPackageLpa: 7,
      highestPackageLpa: 94.25,
      topCompanyName: 'LinkedIn',
    },
    branches: [
      { branch: 'CSE', totalStudents: 622, placedStudents: 442, placementPercentage: 71.06, totalOffers: 594, companies: 120, packagesDisclosed: 442, averagePackageLpa: 12.98, medianPackageLpa: 8.25, highestPackageLpa: 94.25 },
      { branch: 'ECE', totalStudents: 378, placedStudents: 204, placementPercentage: 53.97, totalOffers: 235, companies: 78, packagesDisclosed: 204, averagePackageLpa: 8.68, medianPackageLpa: 6, highestPackageLpa: 62.83 },
      { branch: 'IT', totalStudents: 64, placedStudents: 47, placementPercentage: 73.44, totalOffers: 65, companies: 42, packagesDisclosed: 47, averagePackageLpa: 10.54, medianPackageLpa: 7, highestPackageLpa: 53.14 },
      { branch: 'Intg. MTech', totalStudents: 40, placedStudents: 24, placementPercentage: 60, totalOffers: 35, companies: 22, packagesDisclosed: 24, averagePackageLpa: 9.58, medianPackageLpa: 10.83, highestPackageLpa: 15.5 },
      { branch: 'BT', totalStudents: 45, placedStudents: 17, placementPercentage: 37.78, totalOffers: 17, companies: 14, packagesDisclosed: 17, averagePackageLpa: 7.24, medianPackageLpa: 5, highestPackageLpa: 23.16 },
    ],
    packageBands: [
      { band: 'Disclosed CTC Offers', students: 734 },
    ],
    timeline: [
      { label: 'Aug 25', offers: 259, students: 233 },
      { label: 'Oct 25', offers: 140, students: 118 },
      { label: 'Dec 25', offers: 166, students: 104 },
      { label: 'Feb 26', offers: 132, students: 105 },
      { label: 'May 26', offers: 148, students: 108 },
      { label: 'Aug 26', offers: 101, students: 66 },
    ],
    topByPackage: [
      { company: 'LinkedIn', highestPackageLpa: 94.25, placedStudents: 2, role: 'Software Engineer', lastPlacedAt: '2025-11-14' },
      { company: 'Atlassian', highestPackageLpa: 65.21, placedStudents: 1, role: 'SDE', lastPlacedAt: '2025-10-19' },
      { company: 'Google India', highestPackageLpa: 62.83, placedStudents: 7, role: 'Software Engineer', lastPlacedAt: '2025-12-05' },
      { company: 'Pure Storage', highestPackageLpa: 60.44, placedStudents: 1, role: 'Member of Technical Staff', lastPlacedAt: '2025-09-21' },
      { company: 'Zomato', highestPackageLpa: 56, placedStudents: 10, role: 'SDE', lastPlacedAt: '2025-10-08' },
      { company: 'Microsoft', highestPackageLpa: 53, placedStudents: 2, role: 'Software Engineer', lastPlacedAt: '2025-09-12' },
      { company: 'UBER', highestPackageLpa: 46.8, placedStudents: 2, role: 'Software Engineer', lastPlacedAt: '2025-11-02' },
      { company: 'Amazon', highestPackageLpa: 46.38, placedStudents: 29, role: 'SDE', lastPlacedAt: '2026-01-15' },
      { company: 'PayPal India', highestPackageLpa: 37.29, placedStudents: 1, role: 'Software Engineer', lastPlacedAt: '2025-10-28' },
      { company: 'CISCO', highestPackageLpa: 32.82, placedStudents: 7, role: 'Software Engineer', lastPlacedAt: '2025-09-30' },
    ],
    topByHires: [
      { company: 'Infosys', placedStudents: 206, highestPackageLpa: 9.5, role: 'SP / DSE / SE', lastPlacedAt: '2026-02-20' },
      { company: 'LTIMindtree', placedStudents: 104, highestPackageLpa: 6.5, role: 'Graduate Engineer', lastPlacedAt: '2025-12-18' },
      { company: 'Accenture', placedStudents: 76, highestPackageLpa: 6.5, role: 'ASE / AASE', lastPlacedAt: '2026-01-24' },
      { company: 'Cognizant', placedStudents: 55, highestPackageLpa: 6.75, role: 'GenC / Pro', lastPlacedAt: '2025-11-29' },
      { company: 'HCLTech', placedStudents: 46, highestPackageLpa: 4.5, role: 'Graduate Engineer', lastPlacedAt: '2026-03-11' },
      { company: 'Capgemini', placedStudents: 41, highestPackageLpa: 7.5, role: 'Senior Analyst', lastPlacedAt: '2025-12-08' },
      { company: 'ZS Associates', placedStudents: 40, highestPackageLpa: 13.65, role: 'BTSA / DAA', lastPlacedAt: '2025-10-14' },
      { company: 'Amazon', placedStudents: 29, highestPackageLpa: 46.38, role: 'SDE', lastPlacedAt: '2026-01-15' },
    ],
  },
};

export function normalizeSeason(rawSeason) {
  if (typeof rawSeason === 'string' && VALID_SEASONS.has(rawSeason.trim())) {
    return rawSeason.trim();
  }
  return '202627';
}

function toFiniteNumber(val, fallback = 0) {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

export function parsePackageLpaFromJob(rawPackage, rawInfo) {
  if (typeof rawPackage === 'number' && Number.isFinite(rawPackage) && rawPackage > 0) {
    return rawPackage > 500 ? Number((rawPackage / 100000).toFixed(2)) : rawPackage;
  }
  const combined = `${rawPackage ?? ''} ${rawInfo ?? ''}`.trim();
  if (!combined) return 0;

  const lpaMatch = combined.match(/(\d+(?:\.\d+)?)\s*(?:lpa|lakhs?\b)/i);
  if (lpaMatch) return Number(lpaMatch[1]);

  const crMatch = combined.match(/(\d+(?:\.\d+)?)\s*(?:cr|cpa|crore)/i);
  if (crMatch) return Number((Number(crMatch[1]) * 100).toFixed(2));

  const inrMatch = combined.match(/(\d[\d,]{4,})/);
  if (inrMatch) {
    const rawNum = Number(inrMatch[1].replace(/,/g, ''));
    if (Number.isFinite(rawNum) && rawNum >= 100000) {
      return Number((rawNum / 100000).toFixed(2));
    }
  }
  return 0;
}

function mapBranchRow(raw) {
  return {
    branch: String(raw?.branch ?? '').trim() || 'Other',
    totalStudents: toFiniteNumber(raw?.totalstudents ?? raw?.totalStudents),
    placedStudents: toFiniteNumber(raw?.placedstudents ?? raw?.placedStudents),
    placementPercentage: Number(
      toFiniteNumber(raw?.placementpercentage ?? raw?.placementPercentage).toFixed(2),
    ),
    totalOffers: toFiniteNumber(raw?.totaloffers ?? raw?.totalOffers),
    companies: toFiniteNumber(raw?.companies),
    packagesDisclosed: toFiniteNumber(raw?.studentswithpackage ?? raw?.packagesDisclosed),
    averagePackageLpa: Number(
      toFiniteNumber(raw?.averagepackage ?? raw?.averagePackageLpa).toFixed(2),
    ),
    medianPackageLpa: Number(
      toFiniteNumber(raw?.medianpackage ?? raw?.medianPackageLpa).toFixed(2),
    ),
    highestPackageLpa: Number(
      toFiniteNumber(raw?.highestpackage ?? raw?.highestPackageLpa).toFixed(2),
    ),
  };
}

function normalizeDateIso(rawDate) {
  if (typeof rawDate !== 'string' || !rawDate.trim()) return null;
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

/**
 * Projects ONLY aggregate placement metrics and company offer counts.
 * Zero personal student data is read or emitted.
 */
export function normalizePlacementResponse(branchStatsPayload, companyWisePayload, rawSeason) {
  const season = normalizeSeason(rawSeason);
  const fallback = VERIFIED_PLACEMENT_SNAPSHOTS[season];

  const statsData = branchStatsPayload?.Data ?? branchStatsPayload?.data ?? branchStatsPayload;
  const rawBranches = Array.isArray(statsData?.branches) ? statsData.branches : [];

  const allBranchRaw = rawBranches.find((b) =>
    String(b?.branch ?? '').toLowerCase().includes('all'),
  );
  const concreteBranches = rawBranches
    .filter((b) => !String(b?.branch ?? '').toLowerCase().includes('all'))
    .map(mapBranchRow)
    .filter((b) => b.totalStudents > 0 || b.placedStudents > 0);

  const overviewBranch = allBranchRaw ? mapBranchRow(allBranchRaw) : null;
  const branches = concreteBranches.length > 0 ? concreteBranches : fallback.branches;

  const rawDistribution = Array.isArray(allBranchRaw?.distribution)
    ? allBranchRaw.distribution
    : [];
  const packageBands =
    rawDistribution.length > 0
      ? rawDistribution.map((entry) => ({
          band: String(entry?.band ?? 'Other'),
          students: toFiniteNumber(entry?.students ?? entry?.count),
        }))
      : fallback.packageBands;

  const rawTimeline = Array.isArray(allBranchRaw?.timeline) ? allBranchRaw.timeline : [];
  const timeline =
    rawTimeline.length > 0
      ? rawTimeline
          .map((pt) => ({
            label: String(pt?.label ?? pt?.month ?? ''),
            offers: toFiniteNumber(pt?.offers),
            students: toFiniteNumber(pt?.students ?? pt?.placed),
          }))
          .filter((pt) => pt.label.length > 0)
      : fallback.timeline;

  const companyData = companyWisePayload?.Data ?? companyWisePayload?.data ?? companyWisePayload;
  const rawCompanies = Array.isArray(companyData?.Items)
    ? companyData.Items
    : Array.isArray(companyData?.items)
      ? companyData.items
      : [];

  const projectedCompanies = rawCompanies
    .map((item) => {
      const company = String(item?.company ?? '').trim();
      if (!company) return null;
      const jobs = Array.isArray(item?.jobs) ? item.jobs : [];
      let bestLpa = 0;
      let role = 'Software / Tech';
      for (const job of jobs) {
        const lpa = parsePackageLpaFromJob(job?.package, job?.packageinfo);
        if (lpa > bestLpa) {
          bestLpa = lpa;
          if (job?.jobprofile) role = String(job.jobprofile).trim();
        }
      }
      return {
        company,
        placedStudents: toFiniteNumber(item?.placedstudents ?? item?.placedStudents),
        highestPackageLpa: bestLpa,
        role,
        lastPlacedAt: normalizeDateIso(item?.lastplacedat ?? item?.lastPlacedAt) ?? '—',
      };
    })
    .filter((entry) => entry !== null && (entry.placedStudents > 0 || entry.highestPackageLpa > 0));

  const topByPackage =
    projectedCompanies.length > 0
      ? [...projectedCompanies]
          .filter((c) => c.highestPackageLpa > 0)
          .sort((a, b) => b.highestPackageLpa - a.highestPackageLpa || b.placedStudents - a.placedStudents)
          .slice(0, 10)
      : fallback.topByPackage;

  const topByHires =
    projectedCompanies.length > 0
      ? [...projectedCompanies]
          .filter((c) => c.placedStudents > 0)
          .sort((a, b) => b.placedStudents - a.placedStudents || b.highestPackageLpa - a.highestPackageLpa)
          .slice(0, 10)
      : fallback.topByHires;

  const overview = overviewBranch
    ? {
        totalStudents: overviewBranch.totalStudents || fallback.overview.totalStudents,
        placedStudents: overviewBranch.placedStudents || fallback.overview.placedStudents,
        placementPercentage:
          overviewBranch.placementPercentage || fallback.overview.placementPercentage,
        totalOffers: overviewBranch.totalOffers || fallback.overview.totalOffers,
        companiesHiring: overviewBranch.companies || fallback.overview.companiesHiring,
        totalCompaniesFeed:
          projectedCompanies.length > 0 ? rawCompanies.length : fallback.overview.totalCompaniesFeed,
        packagesDisclosed:
          overviewBranch.packagesDisclosed || fallback.overview.packagesDisclosed,
        averagePackageLpa: overviewBranch.averagePackageLpa || fallback.overview.averagePackageLpa,
        medianPackageLpa: overviewBranch.medianPackageLpa || fallback.overview.medianPackageLpa,
        highestPackageLpa: overviewBranch.highestPackageLpa || fallback.overview.highestPackageLpa,
        topCompanyName: topByPackage[0]?.company ?? fallback.overview.topCompanyName,
      }
    : fallback.overview;

  return {
    ...fallback,
    generatedAt:
      typeof statsData?.generatedat === 'string'
        ? statsData.generatedat
        : fallback.generatedAt,
    overview,
    branches,
    packageBands,
    timeline,
    topByPackage,
    topByHires,
  };
}

function decodeHtmlEntities(input) {
  return String(input ?? '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#8211;/gi, '–')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLacsOrLpaValue(rawTitle) {
  const clean = decodeHtmlEntities(rawTitle);
  const crMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:cr|crore)/i);
  if (crMatch) return Number((Number(crMatch[1]) * 100).toFixed(2));
  const lacMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:lacs?|lakhs?|lpa)\b/i);
  if (lacMatch) return Number(Number(lacMatch[1]).toFixed(2));
  return 0;
}

function extractCompanyFromOfficialDesc(desc) {
  const match = desc.match(/by\s+([^(]+?)(?:\s*\(|$)/i);
  return match ? match[1].trim() : null;
}

/**
 * Parses official JIIT Training & Placement HTML sections (`Placement Highlights - Graduating Batch YYYY`).
 * Extracts only published institutional aggregate cards (zero student PII).
 */
export function parseOfficialJiitPlacementsHtml(html) {
  if (typeof html !== 'string' || !html.trim()) return [];
  const headingRegex =
    /Placement\s+Highlights\s*(?:–|—|-|&ndash;|&mdash;)\s*Graduating\s+Batch\s*(20\d{2})/gi;
  const headings = [...html.matchAll(headingRegex)];
  if (headings.length === 0) return [];

  const parsedBatches = [];
  for (let i = 0; i < headings.length; i += 1) {
    const match = headings[i];
    const batchYear = Number(match[1]);
    if (!Number.isFinite(batchYear)) continue;

    const startIdx = match.index ?? 0;
    const nextHeadingIdx = i + 1 < headings.length ? (headings[i + 1].index ?? html.length) : html.length;
    const nextSectionIdx = html.indexOf('<section', startIdx + 20);
    const endIdx = Math.min(
      nextHeadingIdx,
      nextSectionIdx !== -1 ? nextSectionIdx : html.length,
      startIdx + 12000,
    );
    const block = html.slice(startIdx, endIdx);

    const itemRegex =
      /<div\s+class="title[^"]*">([\s\S]*?)<\/div>\s*<div\s+class="desc[^"]*">([\s\S]*?)<\/div>/gi;
    const pairs = [...block.matchAll(itemRegex)];
    if (pairs.length === 0) continue;

    const academicYear = `${batchYear - 1}-${String(batchYear).slice(-2)}`;
    const record = {
      graduatingBatchYear: batchYear,
      academicYear,
      label: `Graduating Batch ${batchYear}`,
      companiesVisited: 0,
      highestPackageLpa: 0,
      highestPackageDetail: '',
      secondHighestLpa: 0,
      secondHighestDetail: '',
      thirdHighestLpa: 0,
      thirdHighestDetail: '',
      averagePackageLpa: 0,
      medianPackageLpa: 0,
      offerTiers: [],
    };

    for (const pair of pairs) {
      const title = decodeHtmlEntities(pair[1]);
      const desc = decodeHtmlEntities(pair[2]);
      const lowerDesc = desc.toLowerCase();

      if (lowerDesc.includes('companies visited')) {
        const count = Number(title.replace(/[^\d]/g, ''));
        if (Number.isFinite(count) && count > 0) record.companiesVisited = count;
      } else if (lowerDesc.startsWith('highest package')) {
        record.highestPackageLpa = parseLacsOrLpaValue(title);
        record.highestPackageDetail = desc;
      } else if (lowerDesc.startsWith('2nd highest package')) {
        record.secondHighestLpa = parseLacsOrLpaValue(title);
        record.secondHighestDetail = desc;
      } else if (lowerDesc.startsWith('3rd highest package')) {
        record.thirdHighestLpa = parseLacsOrLpaValue(title);
        record.thirdHighestDetail = desc;
      } else if (lowerDesc.includes('average package')) {
        record.averagePackageLpa = parseLacsOrLpaValue(title);
      } else if (lowerDesc.includes('median package')) {
        record.medianPackageLpa = parseLacsOrLpaValue(title);
      } else {
        const tierMatch = desc.match(/(\d+)\s*Companies?\s*-\s*(\d+)\s*Offers?/i);
        if (tierMatch) {
          record.offerTiers.push({
            label: title,
            companies: Number(tierMatch[1]),
            offers: Number(tierMatch[2]),
          });
        }
      }
    }

    if (record.highestPackageLpa > 0 || record.companiesVisited > 0) {
      parsedBatches.push(record);
    }
  }

  return parsedBatches.sort((a, b) => b.graduatingBatchYear - a.graduatingBatchYear);
}

/**
 * Merges NIRF historical records + DuckDNS live/archived datasets + official JIIT T&P highlights
 * into a chronological multi-year trend array (`2021-22` .. latest batch).
 */
export function buildYearlyTrends({
  liveDatasets = {},
  histOverview202526 = null,
  officialBatches = VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
}) {
  const byAcademicYear = new Map();

  for (const row of HISTORICAL_YEARLY_BASELINES) {
    byAcademicYear.set(row.academicYear, { ...row });
  }

  const officialByYear = new Map(
    (officialBatches.length > 0 ? officialBatches : VERIFIED_OFFICIAL_BATCH_SNAPSHOTS).map((b) => [
      b.academicYear,
      b,
    ]),
  );

  const seasonsToMerge = [
    {
      seasonId: '202526',
      academicYear: '2025-26',
      graduatingBatchYear: 2026,
      status: 'ARCHIVED_TRACKER',
      sourceLabel: 'DuckDNS Archive + Official JIIT T&P',
    },
    {
      seasonId: '202627',
      academicYear: '2026-27',
      graduatingBatchYear: 2027,
      status: 'LIVE_ONGOING',
      sourceLabel: 'DuckDNS Live + Official JIIT T&P',
    },
  ];

  for (const meta of seasonsToMerge) {
    const dataset = liveDatasets[meta.seasonId] ?? VERIFIED_PLACEMENT_SNAPSHOTS[meta.seasonId];
    const official = officialByYear.get(meta.academicYear) ?? null;
    const headline2025 =
      meta.seasonId === '202526' ? histOverview202526?.Data?.headline ?? histOverview202526?.headline : null;

    const placedStudents = headline2025?.placed ?? dataset.overview.placedStudents;
    const totalStudents = headline2025?.batchTotal ?? dataset.overview.totalStudents;
    const placementPercentage = Number(
      (headline2025?.pct ?? dataset.overview.placementPercentage).toFixed(2),
    );
    const trackerHighestLpa = headline2025?.highestPackage ?? dataset.overview.highestPackageLpa;
    const officialHighestLpa = official?.highestPackageLpa ?? null;
    const highestPackageLpa = Math.max(trackerHighestLpa || 0, officialHighestLpa || 0);

    const officialTopCompany = official?.highestPackageDetail
      ? extractCompanyFromOfficialDesc(official.highestPackageDetail)
      : null;
    const topCompanyName =
      officialHighestLpa && officialHighestLpa >= trackerHighestLpa && officialTopCompany
        ? `${officialTopCompany} (₹${officialHighestLpa} LPA)`
        : `${dataset.overview.topCompanyName} (₹${trackerHighestLpa} LPA)`;

    byAcademicYear.set(meta.academicYear, {
      academicYear: meta.academicYear,
      graduatingBatchYear: meta.graduatingBatchYear,
      seasonId: meta.seasonId,
      status: meta.status,
      placementPercentage,
      placedStudents,
      totalStudents,
      averagePackageLpa: official?.averagePackageLpa || Number((headline2025?.avgPackage ?? dataset.overview.averagePackageLpa).toFixed(2)),
      medianPackageLpa: official?.medianPackageLpa || Number((headline2025?.medianPackage ?? dataset.overview.medianPackageLpa).toFixed(2)),
      highestPackageLpa,
      trackerHighestLpa,
      officialHighestLpa,
      companiesVisited: official?.companiesVisited || headline2025?.companiesTotal || dataset.overview.companiesHiring,
      totalOffers: headline2025?.totalOffers ?? dataset.overview.totalOffers,
      topCompany: topCompanyName,
      sourceLabel: official ? meta.sourceLabel : 'DuckDNS Placement Tracker',
    });
  }

  // Dynamically include any future graduating batch published on official jiit.ac.in (e.g. 2027-28+)
  for (const official of officialByYear.values()) {
    if (!byAcademicYear.has(official.academicYear)) {
      const company = extractCompanyFromOfficialDesc(official.highestPackageDetail);
      byAcademicYear.set(official.academicYear, {
        academicYear: official.academicYear,
        graduatingBatchYear: official.graduatingBatchYear,
        seasonId: `${official.graduatingBatchYear - 1}${String(official.graduatingBatchYear).slice(-2)}`,
        status: 'OFFICIAL_LIVE',
        placementPercentage: null,
        placedStudents: null,
        totalStudents: null,
        averagePackageLpa: official.averagePackageLpa || null,
        medianPackageLpa: official.medianPackageLpa || null,
        highestPackageLpa: official.highestPackageLpa,
        trackerHighestLpa: null,
        officialHighestLpa: official.highestPackageLpa,
        companiesVisited: official.companiesVisited || null,
        totalOffers: null,
        topCompany: company ? `${company} (₹${official.highestPackageLpa} LPA)` : `₹${official.highestPackageLpa} LPA`,
        sourceLabel: 'Official JIIT T&P Live',
      });
    }
  }

  return [...byAcademicYear.values()].sort((a, b) => a.graduatingBatchYear - b.graduatingBatchYear);
}

async function fetchJsonSafe(url, fetchImpl, signal) {
  const res = await fetchImpl(url, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

export async function fetchLivePlacements(rawSeason, fetchImpl = fetch) {
  const season = normalizeSeason(rawSeason);
  const otherSeason = season === '202627' ? '202526' : '202627';

  const seasonQuery = season === '202526' ? '?season=202526' : '';
  const companyQuery =
    season === '202526' ? '?page=1&pageSize=100&season=202526' : '?page=1&pageSize=100';
  const otherSeasonQuery = otherSeason === '202526' ? '?season=202526' : '';

  const branchUrl = `${DUCKDNS_ORIGIN}/api/placements/branch-stats${seasonQuery}`;
  const companyUrl = `${DUCKDNS_ORIGIN}/api/placements/company-wise${companyQuery}`;
  const siblingBranchUrl = `${DUCKDNS_ORIGIN}/api/placements/branch-stats${otherSeasonQuery}`;
  const histOverviewUrl = `${DUCKDNS_ORIGIN}/api/placements/hist/overview?season=202526`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const [branchRes, companyRes, siblingRes, histRes, officialHtmlRes] = await Promise.allSettled([
      fetchJsonSafe(branchUrl, fetchImpl, controller.signal),
      fetchJsonSafe(companyUrl, fetchImpl, controller.signal),
      fetchJsonSafe(siblingBranchUrl, fetchImpl, controller.signal),
      fetchJsonSafe(histOverviewUrl, fetchImpl, controller.signal),
      fetchImpl(OFFICIAL_JIIT_PLACEMENT_URL, {
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'JIIT-Toppers-PlacementSync/1.0',
        },
        signal: controller.signal,
      }).then((res) => {
        if (!res.ok) throw new Error(`Official JIIT HTTP ${res.status}`);
        return res.text();
      }),
    ]);

    const duckLive = branchRes.status === 'fulfilled';
    const data = duckLive
      ? normalizePlacementResponse(
          branchRes.value,
          companyRes.status === 'fulfilled' ? companyRes.value : null,
          season,
        )
      : VERIFIED_PLACEMENT_SNAPSHOTS[season];

    const siblingDataset =
      siblingRes.status === 'fulfilled'
        ? normalizePlacementResponse(siblingRes.value, null, otherSeason)
        : VERIFIED_PLACEMENT_SNAPSHOTS[otherSeason];

    const parsedOfficial =
      officialHtmlRes.status === 'fulfilled'
        ? parseOfficialJiitPlacementsHtml(officialHtmlRes.value)
        : [];
    const officialLive = parsedOfficial.length > 0;
    const officialBatches = officialLive ? parsedOfficial : VERIFIED_OFFICIAL_BATCH_SNAPSHOTS;

    const yearlyTrends = buildYearlyTrends({
      liveDatasets: {
        [season]: data,
        [otherSeason]: siblingDataset,
      },
      histOverview202526: histRes.status === 'fulfilled' ? histRes.value : null,
      officialBatches,
    });

    return {
      season,
      sourceStatus: duckLive ? 'LIVE' : 'SNAPSHOT_FALLBACK',
      officialStatus: officialLive ? 'LIVE' : 'SNAPSHOT_FALLBACK',
      autoSyncIntervalSeconds: 120,
      fetchedAt: new Date().toISOString(),
      data,
      officialBatches,
      yearlyTrends,
    };
  } finally {
    clearTimeout(timer);
  }
}
