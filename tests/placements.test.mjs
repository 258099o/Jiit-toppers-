import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildYearlyTrends,
  fetchLivePlacements,
  normalizePlacementResponse,
  normalizeSeason,
  OFFICIAL_JIIT_PLACEMENT_URL,
  parseOfficialJiitPlacementsHtml,
  parsePackageLpaFromJob,
  VERIFIED_PLACEMENT_SNAPSHOTS,
} from '../lib/placements-data.mjs';

test('normalizeSeason defaults cleanly and accepts valid seasons', () => {
  assert.equal(normalizeSeason('202627'), '202627');
  assert.equal(normalizeSeason('202526'), '202526');
  assert.equal(normalizeSeason('invalid'), '202627');
  assert.equal(normalizeSeason(null), '202627');
});

test('parsePackageLpaFromJob extracts LPA, Crore, and raw INR accurately', () => {
  assert.equal(parsePackageLpaFromJob('56 LPA', ''), 56);
  assert.equal(parsePackageLpaFromJob('INR 12.5 Lakhs', ''), 12.5);
  assert.equal(parsePackageLpaFromJob('1.15 Cr', ''), 115);
  assert.equal(parsePackageLpaFromJob(2400000, ''), 24);
  assert.equal(parsePackageLpaFromJob('Not disclosed', ''), 0);
});

test('normalizePlacementResponse projects live aggregates and strips student PII', () => {
  const mockBranchStats = {
    Data: {
      graduatingbatch: 'Batch 2026-27',
      generatedat: '2026-12-19T12:00:00Z',
      branches: [
        {
          branch: 'All branches',
          totalstudents: 1000,
          placedstudents: 600,
          placementpercentage: 60,
          totaloffers: 700,
          companies: 80,
          studentswithpackage: 500,
          averagepackage: 10.5,
          medianpackage: 8.5,
          highestpackage: 60,
          distribution: [{ band: '10+ LPA', students: 150 }],
          timeline: [{ label: 'Sep 26', offers: 200, students: 180 }],
        },
        {
          branch: 'CSE',
          totalstudents: 500,
          placedstudents: 350,
          placementpercentage: 70,
          totaloffers: 410,
          companies: 70,
          studentswithpackage: 300,
          averagepackage: 12.1,
          medianpackage: 9.2,
          highestpackage: 60,
        },
      ],
    },
  };

  const mockCompanyWise = {
    Data: {
      Items: [
        {
          company: 'Acme Cloud',
          placedstudents: 12,
          lastplacedat: '2026-12-15T10:00:00Z',
          jobs: [{ jobprofile: 'SDE-1', package: '42 LPA' }],
          studentEmailSecret: 'should-never-appear@jiit.ac.in',
        },
      ],
    },
  };

  const result = normalizePlacementResponse(mockBranchStats, mockCompanyWise, '202627');
  assert.equal(result.overview.placementPercentage, 60);
  assert.equal(result.overview.averagePackageLpa, 10.5);
  assert.equal(result.overview.medianPackageLpa, 8.5);
  assert.equal(result.overview.highestPackageLpa, 60);
  assert.equal(result.branches[0].branch, 'CSE');
  assert.equal(result.topByPackage[0].company, 'Acme Cloud');
  assert.equal(result.topByPackage[0].highestPackageLpa, 42);
  assert.equal(JSON.stringify(result).includes('should-never-appear'), false);
});

test('fetchLivePlacements falls back gracefully to verified snapshot on network failure', async () => {
  const failingFetch = async () => {
    throw new Error('offline');
  };
  const res = await fetchLivePlacements('202526', failingFetch);
  assert.equal(res.season, '202526');
  assert.equal(res.sourceStatus, 'SNAPSHOT_FALLBACK');
  assert.equal(res.officialStatus, 'SNAPSHOT_FALLBACK');
  assert.equal(
    res.data.overview.highestPackageLpa,
    VERIFIED_PLACEMENT_SNAPSHOTS['202526'].overview.highestPackageLpa,
  );
  assert.equal(res.data.overview.topCompanyName, 'LinkedIn');
  assert.ok(Array.isArray(res.yearlyTrends) && res.yearlyTrends.length >= 6);
});

test('parseOfficialJiitPlacementsHtml parses multiple batches and future official updates automatically', () => {
  const sampleHtml = `
    <div class="mainheading__large">Placement Highlights &ndash; Graduating Batch 2028</div>
    <div class="highlights">
      <div class="item"><div class="title ">145</div><div class="desc">Quality Companies Visited So Far</div></div>
      <div class="item"><div class="title ">Rs. 71.50 Lacs</div><div class="desc">Highest Package by Atlassian (4 Offers)</div></div>
      <div class="item"><div class="title ">Rs. 11.40 Lacs</div><div class="desc">Average Package</div></div>
      <div class="item"><div class="title ">Rs. 8.50 Lacs</div><div class="desc">Median Package</div></div>
    </div>
    <div class="mainheading__large">Placement Highlights – Graduating Batch 2027</div>
    <div class="highlights">
      <div class="item"><div class="title ">202</div><div class="desc">Quality Companies Visited So Far</div></div>
      <div class="item"><div class="title ">Rs. 62.83 Lacs</div><div class="desc">Highest Package by Google (3 Offers)</div></div>
      <div class="item"><div class="title ">Rs. 56.00 Lacs</div><div class="desc">2nd Highest Package by Zomato (2 Offer)</div></div>
      <div class="item"><div class="title ">Rs. 46.38 Lacs</div><div class="desc">3rd Highest Package by Amazon (17 Offers)</div></div>
      <div class="item"><div class="title ">Rs. 13.00 to Rs. 46.37 Lacs</div><div class="desc">Package (28 Companies - 108 Offers)</div></div>
      <div class="item"><div class="title ">Rs. 10.62 Lacs</div><div class="desc">Average Package</div></div>
      <div class="item"><div class="title ">Rs. 8.00 Lacs</div><div class="desc">Median Package</div></div>
    </div>
  `;

  const parsed = parseOfficialJiitPlacementsHtml(sampleHtml);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].graduatingBatchYear, 2028);
  assert.equal(parsed[0].academicYear, '2027-28');
  assert.equal(parsed[0].highestPackageLpa, 71.5);
  assert.equal(parsed[0].companiesVisited, 145);

  assert.equal(parsed[1].graduatingBatchYear, 2027);
  assert.equal(parsed[1].highestPackageLpa, 62.83);
  assert.equal(parsed[1].secondHighestLpa, 56);
  assert.equal(parsed[1].offerTiers[0].offers, 108);

  const trends = buildYearlyTrends({ officialBatches: parsed });
  const batch27 = trends.find((t) => t.academicYear === '2026-27');
  const batch28 = trends.find((t) => t.academicYear === '2027-28');
  assert.ok(batch27);
  assert.equal(batch27.highestPackageLpa, 62.83);
  assert.equal(batch27.trackerHighestLpa, 56);
  assert.ok(batch28);
  assert.equal(batch28.highestPackageLpa, 71.5);
  assert.equal(batch28.status, 'OFFICIAL_LIVE');
});

test('fetchLivePlacements syncs DuckDNS + official JIIT without touching /students PII endpoint', async () => {
  const requestedUrls = [];
  const mockFetch = async (url) => {
    requestedUrls.push(String(url));
    if (String(url) === OFFICIAL_JIIT_PLACEMENT_URL) {
      return {
        ok: true,
        text: async () => `
          <div class="mainheading__large">Placement Highlights – Graduating Batch 2027</div>
          <div class="item"><div class="title ">210</div><div class="desc">Quality Companies Visited So Far</div></div>
          <div class="item"><div class="title ">Rs. 64.50 Lacs</div><div class="desc">Highest Package by Google (4 Offers)</div></div>
          <div class="item"><div class="title ">Rs. 10.90 Lacs</div><div class="desc">Average Package</div></div>
          <div class="item"><div class="title ">Rs. 8.20 Lacs</div><div class="desc">Median Package</div></div>
        `,
      };
    }
    if (String(url).includes('/api/placements/branch-stats')) {
      return {
        ok: true,
        json: async () => ({
          Data: {
            generatedat: '2026-12-20T09:00:00Z',
            branches: [
              {
                branch: 'All branches',
                totalstudents: 1322,
                placedstudents: 580,
                placementpercentage: 43.87,
                totaloffers: 690,
                companies: 75,
                studentswithpackage: 380,
                averagepackage: 9.7,
                medianpackage: 8,
                highestpackage: 58,
              },
            ],
          },
        }),
      };
    }
    if (String(url).includes('/api/placements/company-wise')) {
      return { ok: true, json: async () => ({ Data: { Items: [] } }) };
    }
    return { ok: false, status: 404 };
  };

  const res = await fetchLivePlacements('202627', mockFetch);
  assert.equal(res.sourceStatus, 'LIVE');
  assert.equal(res.officialStatus, 'LIVE');
  assert.equal(res.autoSyncIntervalSeconds, 120);
  assert.equal(res.officialBatches[0].highestPackageLpa, 64.5);
  const live27 = res.yearlyTrends.find((t) => t.academicYear === '2026-27');
  assert.equal(live27?.placementPercentage, 43.87);
  assert.equal(live27?.highestPackageLpa, 64.5);
  assert.equal(
    requestedUrls.some((u) => u.includes('/api/placements/students')),
    false,
  );
});
