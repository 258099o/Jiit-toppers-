/**
 * JIIT placement statistics from JIIT's own sources only: the Training &
 * Placement page on jiit.ac.in (read live, with the last verified copy as a
 * fallback) and the institute's NIRF reports. Aggregates only; no student data.
 */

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
 * Placement records from JIIT's NIRF submissions and T&P announcements.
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
    officialHighestLpa: 62.0,
    companiesVisited: 175,
    totalOffers: null,
    topCompany: 'Atlassian (₹62.00 LPA)',
    sourceLabel: 'Official JIIT T&P Record',
  },
];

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

/** One row per graduating batch: NIRF years, then each official T&P batch. */
export function buildYearlyTrends({ officialBatches = VERIFIED_OFFICIAL_BATCH_SNAPSHOTS } = {}) {
  const byYear = new Map(HISTORICAL_YEARLY_BASELINES.map(row => [row.academicYear, { ...row }]));
  const batches = officialBatches.length ? officialBatches : VERIFIED_OFFICIAL_BATCH_SNAPSHOTS;
  for (const batch of batches) {
    const company = extractCompanyFromOfficialDesc(batch.highestPackageDetail);
    const previous = byYear.get(batch.academicYear);
    byYear.set(batch.academicYear, {
      academicYear: batch.academicYear,
      graduatingBatchYear: batch.graduatingBatchYear,
      seasonId: `${batch.graduatingBatchYear - 1}${String(batch.graduatingBatchYear).slice(-2)}`,
      status: 'OFFICIAL_TNP',
      placementPercentage: previous?.placementPercentage ?? null,
      placedStudents: previous?.placedStudents ?? null,
      totalStudents: previous?.totalStudents ?? null,
      averagePackageLpa: batch.averagePackageLpa || null,
      medianPackageLpa: batch.medianPackageLpa || previous?.medianPackageLpa || null,
      highestPackageLpa: batch.highestPackageLpa || previous?.highestPackageLpa || null,
      officialHighestLpa: batch.highestPackageLpa || null,
      companiesVisited: batch.companiesVisited || null,
      totalOffers: batch.offerTiers?.reduce((sum, tier) => sum + tier.offers, 0) || null,
      topCompany: company ? `${company} (₹${batch.highestPackageLpa} LPA)` : `₹${batch.highestPackageLpa} LPA`,
      sourceLabel: 'JIIT Training & Placement page',
    });
  }
  return [...byYear.values()].sort((a, b) => a.graduatingBatchYear - b.graduatingBatchYear);
}

import { getCircuitBreaker } from './http/circuit-breaker.mjs';

const placementsBreaker = getCircuitBreaker('placements-official', { failureThreshold: 3, cooldownMs: 60_000 });

/** Reads JIIT's placement page with circuit-breaker protection; falls back to the last verified copy. */
export async function fetchOfficialPlacements(fetchImpl = fetch) {
  let batches = [];
  if (placementsBreaker.canAttempt()) {
    try {
      const res = await fetchImpl(OFFICIAL_JIIT_PLACEMENT_URL, {
        headers: { Accept: 'text/html,application/xhtml+xml', 'User-Agent': 'JIIT-Toppers-PlacementSync/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        batches = parseOfficialJiitPlacementsHtml(await res.text());
        placementsBreaker.recordSuccess();
      } else {
        placementsBreaker.recordFailure();
      }
    } catch {
      placementsBreaker.recordFailure();
      batches = [];
    }
  }
  const live = batches.length > 0;
  const officialBatches = live ? batches : VERIFIED_OFFICIAL_BATCH_SNAPSHOTS;
  return {
    officialStatus: live ? 'LIVE' : 'SNAPSHOT_FALLBACK',
    fetchedAt: new Date().toISOString(),
    officialUrl: OFFICIAL_JIIT_PLACEMENT_URL,
    officialBatches,
    yearlyTrends: buildYearlyTrends({ officialBatches }),
  };
}
