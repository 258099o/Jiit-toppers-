import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_HACKATHON_FILTERS,
  buildTeamInviteText,
  daysUntilDate,
  filterHackathons,
  getTabCounts,
  isNationalCategory,
  isNearCollege,
  isOtherCity,
  matchesCityQuery,
  matchesPreferredCity,
  sortHackathons,
} from '../lib/hackathons.mjs';
import { buildHackathonsIcs } from '../lib/hackathon-ics.mjs';
import { SAMPLE_HACKATHONS as SEED_HACKATHONS } from './fixtures/sample-hackathons.mjs';

const noidaPrefs = { campus: 'Sector 62', preferredCity: 'Noida' };

test('near-college filter includes JIIT campus and Delhi NCR hackathons', () => {
  const near = filterHackathons(
    SEED_HACKATHONS,
    { ...DEFAULT_HACKATHON_FILTERS, tab: 'NEAR_COLLEGE' },
    noidaPrefs,
  );
  assert.ok(near.some((h) => h.id === 'hackjiit-sec62'));
  assert.ok(near.some((h) => h.id === 'delhi-ncr-hack'));
  assert.ok(!near.some((h) => h.id === 'iitb-techfest-hack'));
  assert.equal(isNearCollege(SEED_HACKATHONS[0]), false);
});

test('national hackathons tab includes all NATIONAL-level and pan-India events', () => {
  const national = filterHackathons(
    SEED_HACKATHONS,
    { ...DEFAULT_HACKATHON_FILTERS, tab: 'ONLINE_NATIONAL' },
    noidaPrefs,
  );
  assert.ok(national.some((h) => h.id === 'sih-national'));
  assert.ok(national.some((h) => h.id === 'flipkart-grid'));
  assert.ok(national.some((h) => h.id === 'iitb-techfest-hack'));
  assert.ok(national.some((h) => h.id === 'bengaluru-ai-build'));
  assert.equal(isNationalCategory(SEED_HACKATHONS[1]), false);
});

test('city aliases and state matching work for preferred city and city filter', () => {
  const blrPrefs = { campus: 'Sector 62', preferredCity: 'Bangalore' };
  const inBlr = filterHackathons(
    SEED_HACKATHONS,
    { ...DEFAULT_HACKATHON_FILTERS, tab: 'MY_CITY' },
    blrPrefs,
  );
  assert.ok(inBlr.some((h) => h.id === 'bengaluru-ai-build'));
  assert.ok(matchesCityQuery(SEED_HACKATHONS[6], 'Bangalore'));
  assert.ok(matchesCityQuery(SEED_HACKATHONS[3], 'NCR'));

  const mumbaiPrefs = { campus: 'Sector 62', preferredCity: 'Mumbai' };
  const otherThanMumbai = filterHackathons(
    SEED_HACKATHONS,
    { ...DEFAULT_HACKATHON_FILTERS, tab: 'OTHER_CITIES' },
    mumbaiPrefs,
  );
  assert.ok(otherThanMumbai.some((h) => h.id === 'jaipur-hack-fest'));
  assert.ok(!otherThanMumbai.some((h) => h.id === 'iitb-techfest-hack'));
  assert.equal(matchesPreferredCity(SEED_HACKATHONS[5], 'Mumbai'), true);
  assert.equal(isOtherCity(SEED_HACKATHONS[5], 'Mumbai'), false);
});

test('status filter and tabCounts reflect active non-tab filters accurately', () => {
  const filters = { ...DEFAULT_HACKATHON_FILTERS, level: 'NATIONAL', mode: 'OFFLINE' };
  const counts = getTabCounts(SEED_HACKATHONS, filters, noidaPrefs);
  assert.equal(counts.ALL, 1);
  assert.equal(counts.ONLINE_NATIONAL, 1);
  assert.equal(counts.NEAR_COLLEGE, 0);

  const teamForming = filterHackathons(
    SEED_HACKATHONS,
    { ...DEFAULT_HACKATHON_FILTERS, status: 'FORMING_TEAM' },
    noidaPrefs,
  );
  assert.deepEqual(
    teamForming.map((h) => h.id),
    ['hackjiit-sec62'],
  );
});

test('daysUntilDate and open-deadline filter validate dates and respect reference date', () => {
  const refDate = new Date(2026, 11, 25); // 2026-12-25
  assert.equal(daysUntilDate('2026-12-28', refDate), 3);
  assert.equal(daysUntilDate('2026-12-22', refDate), -3);
  assert.equal(daysUntilDate('2026-02-31', refDate), null);

  const openOnly = filterHackathons(
    SEED_HACKATHONS,
    { ...DEFAULT_HACKATHON_FILTERS, onlyOpenDeadlines: true },
    noidaPrefs,
    refDate,
  );
  assert.ok(!openOnly.some((h) => h.id === 'iitb-techfest-hack'));
  assert.ok(openOnly.some((h) => h.id === 'sih-national'));
});

test('sortHackathons places pinned entries first then earliest registration deadline', () => {
  const sorted = sortHackathons(SEED_HACKATHONS);
  assert.equal(sorted[0].pinned, true);
  assert.equal(sorted[0].id, 'hackjiit-sec62');
  assert.equal(sorted[1].id, 'sih-national');
});

test('buildTeamInviteText and buildHackathonsIcs output expected fields', () => {
  const sih = SEED_HACKATHONS.find((h) => h.id === 'sih-national');
  assert.ok(sih);
  const invite = buildTeamInviteText(sih, 'Sector 62');
  assert.match(invite, /Smart India Hackathon/);
  assert.match(invite, /JIIT Sector 62/);
  assert.match(invite, /4\/6 members/);

  const ics = buildHackathonsIcs([sih]);
  assert.match(ics, /^BEGIN:VCALENDAR/);
  assert.match(ics, /\[Deadline\] Smart India Hackathon/);
  assert.match(ics, /\[Hackathon\] Smart India Hackathon/);
  assert.match(ics, /END:VCALENDAR$/);
});
