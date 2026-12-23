import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildYearlyTrends,
  fetchOfficialPlacements,
  HISTORICAL_YEARLY_BASELINES,
  OFFICIAL_JIIT_PLACEMENT_URL,
  parseOfficialJiitPlacementsHtml,
  VERIFIED_OFFICIAL_BATCH_SNAPSHOTS,
} from '../lib/placements-data.mjs';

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
  assert.ok(batch28);
  assert.equal(batch28.highestPackageLpa, 71.5);
  assert.equal(batch28.status, 'OFFICIAL_TNP');
  assert.equal(batch27.totalOffers, 108);
});

test('fetchOfficialPlacements reads only JIIT\'s own page', async () => {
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
  const seen = [];
  const payload = await fetchOfficialPlacements(async (url) => {
    seen.push(String(url));
    return new Response(sampleHtml, { status: 200 });
  });
  assert.deepEqual(seen, [OFFICIAL_JIIT_PLACEMENT_URL]);
  assert.equal(payload.officialStatus, 'LIVE');
  assert.equal(payload.officialBatches[0].graduatingBatchYear, 2028);
});

test('fetchOfficialPlacements falls back to the verified copy when JIIT is unreachable', async () => {
  const payload = await fetchOfficialPlacements(async () => { throw new Error('offline'); });
  assert.equal(payload.officialStatus, 'SNAPSHOT_FALLBACK');
  assert.deepEqual(payload.officialBatches, VERIFIED_OFFICIAL_BATCH_SNAPSHOTS);
  assert.ok(payload.yearlyTrends.length >= HISTORICAL_YEARLY_BASELINES.length);
  assert.ok(payload.yearlyTrends.every((row) => /NIRF|JIIT/.test(row.sourceLabel)));
});
