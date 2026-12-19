const VALID_SEASONS = new Set(['202627', '202526']);

const DUCKDNS_ORIGIN = 'https://jiitplacements.duckdns.org';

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

export async function fetchLivePlacements(rawSeason, fetchImpl = fetch) {
  const season = normalizeSeason(rawSeason);
  const seasonQuery = season === '202526' ? '?season=202526' : '';
  const companyQuery =
    season === '202526' ? '?page=1&pageSize=100&season=202526' : '?page=1&pageSize=100';

  const branchUrl = `${DUCKDNS_ORIGIN}/api/placements/branch-stats${seasonQuery}`;
  const companyUrl = `${DUCKDNS_ORIGIN}/api/placements/company-wise${companyQuery}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const [branchRes, companyRes] = await Promise.all([
        fetchImpl(branchUrl, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        }),
        fetchImpl(companyUrl, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        }),
      ]);

      if (!branchRes.ok) {
        throw new Error(`Branch stats HTTP ${branchRes.status}`);
      }

      const branchJson = await branchRes.json();
      const companyJson = companyRes.ok ? await companyRes.json() : null;
      const normalized = normalizePlacementResponse(branchJson, companyJson, season);

      return {
        season,
        sourceStatus: 'LIVE',
        fetchedAt: new Date().toISOString(),
        data: normalized,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return {
      season,
      sourceStatus: 'SNAPSHOT_FALLBACK',
      fetchedAt: new Date().toISOString(),
      data: VERIFIED_PLACEMENT_SNAPSHOTS[season],
    };
  }
}
