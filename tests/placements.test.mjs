import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchLivePlacements,
  normalizePlacementResponse,
  normalizeSeason,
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
  assert.equal(res.data.overview.highestPackageLpa, VERIFIED_PLACEMENT_SNAPSHOTS['202526'].overview.highestPackageLpa);
  assert.equal(res.data.overview.topCompanyName, 'LinkedIn');
});
