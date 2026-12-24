import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyAdminReviewAction,
  buildSeedStoreRecords,
  createPendingHackathonRecord,
  dedupeHackathons,
  deleteHackathonRecord,
  findDuplicateHackathon,
  purgeCompletedRecords,
  toPublicHackathonView,
} from '../lib/hackathon-moderation.mjs';
import { SAMPLE_HACKATHONS } from './fixtures/sample-hackathons.mjs';
import {
  isCompletedHackathon,
  validateHackathonSubmission,
  validateOfficialHackathonUrl,
} from '../lib/hackathon-validation.mjs';

const refNow = new Date(2026, 11, 15); // 2026-12-15

const validSubmission = {
  title: 'HackDelhi Winter Edition',
  organizer: 'IIIT-Delhi Tech Club',
  level: 'REGIONAL',
  mode: 'OFFLINE',
  scope: 'NEAR_COLLEGE',
  city: 'New Delhi',
  state: 'Delhi',
  venue: 'IIIT-Delhi Campus, Okhla',
  registrationDeadline: '2026-12-25',
  eventStartDate: '2027-01-05',
  eventEndDate: '2027-01-06',
  teamMin: 2,
  teamMax: 4,
  prizePool: 'INR 1,00,000',
  tracks: ['AI/ML', 'CivicTech'],
  url: 'https://devfolio.co/hackdelhi',
  description: 'A 24-hour student hackathon open to Delhi-NCR engineering colleges.',
  notes: 'Carry college ID card.',
  submittedByName: 'Aarav Sharma',
};

test('rejects fake, insecure, localhost, IP, credential, and shortener URLs', () => {
  const badUrls = [
    'http://devfolio.co/hack',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'https://localhost/hack',
    'https://127.0.0.1/hack',
    'https://192.168.1.5/hack',
    'https://[::1]/hack',
    'https://example.com/hack',
    'https://fake-event.test/hack',
    'https://portal.local/hack',
    'https://bit.ly/3fake',
    'https://user:pass@devfolio.co/hack',
    'https://devfolio.co:8443/hack',
    'not-a-url',
  ];

  for (const url of badUrls) {
    const res = validateOfficialHackathonUrl(url);
    assert.equal(res.ok, false, `Expected URL to be rejected: ${url}`);
  }

  const good = validateOfficialHackathonUrl('https://www.sih.gov.in/');
  assert.equal(good.ok, true);
});

test('blocks mass-assignment privilege escalation and incomplete/past submissions', () => {
  const escalated = validateHackathonSubmission(
    { ...validSubmission, moderationStatus: 'APPROVED' },
    refNow,
  );
  assert.equal(escalated.ok, false);
  assert.equal(escalated.code, 'DISALLOWED_FIELD');

  const sourceOverride = validateHackathonSubmission(
    { ...validSubmission, sourceKind: 'CURATED' },
    refNow,
  );
  assert.equal(sourceOverride.ok, false);

  const shortDesc = validateHackathonSubmission(
    { ...validSubmission, description: 'Too short' },
    refNow,
  );
  assert.equal(shortDesc.ok, false);

  const pastEvent = validateHackathonSubmission(
    {
      ...validSubmission,
      registrationDeadline: '2026-12-01',
      eventStartDate: '2026-12-10',
      eventEndDate: '2026-12-11',
    },
    refNow,
  );
  assert.equal(pastEvent.ok, false);
  assert.equal(pastEvent.code, 'EVENT_ALREADY_COMPLETED');
});

test('both student and automated system requests always start as PENDING until Admin approves', () => {
  const validated = validateHackathonSubmission(validSubmission, refNow);
  assert.equal(validated.ok, true);

  const studentReq = createPendingHackathonRecord(validated.data, {
    sourceKind: 'STUDENT_REQUEST',
    urlCheckStatus: 'VERIFIED_REACHABLE',
    now: refNow,
  });
  assert.equal(studentReq.moderationStatus, 'PENDING');
  assert.equal(studentReq.sourceKind, 'STUDENT_REQUEST');

  const systemReq = createPendingHackathonRecord(validated.data, {
    sourceKind: 'SYSTEM_REQUEST',
    urlCheckStatus: 'VERIFIED_REACHABLE',
    now: refNow,
  });
  assert.equal(systemReq.moderationStatus, 'PENDING');
  assert.equal(systemReq.sourceKind, 'SYSTEM_REQUEST');

  const store = [studentReq, systemReq];
  assert.equal(store.filter((r) => r.moderationStatus === 'APPROVED').length, 0);

  const approved = applyAdminReviewAction(store, studentReq.id, {
    action: 'APPROVE',
    now: refNow,
  });
  assert.equal(approved.ok, true);
  assert.equal(approved.record.moderationStatus, 'APPROVED');

  const publicView = toPublicHackathonView(approved.record);
  assert.equal(publicView.moderationStatus, 'APPROVED');

  const rejected = applyAdminReviewAction(approved.records, systemReq.id, {
    action: 'REJECT',
    rejectionReason: 'Duplicate event',
    now: refNow,
  });
  assert.equal(rejected.ok, true);
  assert.equal(rejected.record.moderationStatus, 'REJECTED');

  const deleted = deleteHackathonRecord(rejected.records, systemReq.id);
  assert.equal(deleted.ok, true);
  assert.equal(deleted.records.some((r) => r.id === systemReq.id), false);
});

test('automatically deletes completed hackathons once eventEndDate has passed', () => {
  const seeds = buildSeedStoreRecords(refNow, SAMPLE_HACKATHONS);
  const completedRecord = {
    ...seeds[0],
    id: 'completed-hack',
    eventStartDate: '2026-12-10',
    eventEndDate: '2026-12-14', // Before 2026-12-15
  };
  const endsTodayRecord = {
    ...seeds[0],
    id: 'ends-today-hack',
    eventStartDate: '2026-12-14',
    eventEndDate: '2026-12-15', // Ends today -> still active today
  };

  assert.equal(isCompletedHackathon('2026-12-14', refNow), true);
  assert.equal(isCompletedHackathon('2026-12-15', refNow), false);

  const purged = purgeCompletedRecords([...seeds, completedRecord, endsTodayRecord], refNow);
  assert.equal(purged.purgedCount, 1);
  assert.deepEqual(purged.purgedIds, ['completed-hack']);
  assert.equal(purged.active.some((r) => r.id === 'completed-hack'), false);
  assert.equal(purged.active.some((r) => r.id === 'ends-today-hack'), true);
});

test('shows Suggested by attribution for verified student submissions and prevents duplicates', () => {
  const validated = validateHackathonSubmission(validSubmission, refNow);
  assert.equal(validated.ok, true);

  const studentReq = createPendingHackathonRecord(validated.data, {
    sourceKind: 'STUDENT_REQUEST',
    urlCheckStatus: 'VERIFIED_REACHABLE',
    now: refNow,
  });
  const approved = applyAdminReviewAction([studentReq], studentReq.id, {
    action: 'APPROVE',
    now: refNow,
  });
  assert.equal(approved.ok, true);

  const publicCard = toPublicHackathonView(approved.record);
  assert.equal(publicCard.submittedByName, 'Aarav Sharma');

  // Same hackathon (even with slight punctuation/casing difference or same event URL) is detected as duplicate
  const dupByTitle = findDuplicateHackathon(approved.records, {
    ...validated.data,
    title: '  hackdelhi   winter edition! ',
  });
  assert.ok(dupByTitle);

  const dupByUrl = findDuplicateHackathon(approved.records, {
    ...validated.data,
    title: 'Different Name Same Event URL',
    eventStartDate: '2027-02-01',
    url: 'https://www.devfolio.co/hackdelhi/',
  });
  assert.ok(dupByUrl);

  // Display deduplication keeps only one copy even if two duplicate records existed
  const secondCopy = { ...publicCard, id: 'hack-duplicate-copy' };
  const deduped = dedupeHackathons([publicCard, secondCopy]);
  assert.equal(deduped.length, 1);

  // Admin cannot approve a second duplicate copy into APPROVED
  const pendingCopy = createPendingHackathonRecord(validated.data, {
    sourceKind: 'STUDENT_REQUEST',
    urlCheckStatus: 'VERIFIED_REACHABLE',
    now: refNow,
    id: 'hack-pending-dup',
  });
  const blockedApprove = applyAdminReviewAction(
    [approved.record, pendingCopy],
    pendingCopy.id,
    { action: 'APPROVE', now: refNow },
  );
  assert.equal(blockedApprove.ok, false);
  assert.equal(blockedApprove.code, 'DUPLICATE_HACKATHON');
});
