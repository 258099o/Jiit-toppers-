import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyHackathon,
  extractTracks,
  inferCityAndState,
} from '../lib/hackathon-classifier.mjs';

test('classifies JIIT campus events as COLLEGE and NEAR_COLLEGE', () => {
  const res = classifyHackathon({
    title: 'HackJIIT Winter Buildathon',
    organizer: 'OSDC & IEEE JIIT Sector 62',
    description: '24-hour student hackathon on AI Agents and Web3 at JIIT Noida.',
    mode: 'OFFLINE',
    venue: 'JIIT Sector 62 Campus',
  });

  assert.equal(res.level, 'COLLEGE');
  assert.equal(res.scope, 'NEAR_COLLEGE');
  assert.equal(res.city, 'Noida');
  assert.equal(res.state, 'Uttar Pradesh');
  assert.ok(res.tracks.includes('AI/ML'));
  assert.ok(res.tracks.includes('Web3 / Blockchain'));
});

test('classifies corporate hiring hackathons as CORPORATE and ONLINE_NATIONAL when online', () => {
  const res = classifyHackathon({
    title: 'ZECKATHON | Mega-Hackathon 2027 – Win to Get Hired',
    organizer: 'Zetheta Algorithms Pvt. Ltd',
    description: 'National coding & AI challenge with stipends and pre-placement interviews.',
    mode: 'ONLINE',
    prizePool: 'INR 30,00,000 Stipend & Hiring',
  });

  assert.equal(res.level, 'CORPORATE');
  assert.equal(res.scope, 'ONLINE_NATIONAL');
  assert.equal(res.city, 'Online (Pan-India)');
});

test('classifies NCR events near Noida as NEAR_COLLEGE and IIT/NIT outstation as NATIONAL + OTHER_CITY', () => {
  const ncr = classifyHackathon({
    title: 'Flat Hack',
    organizer: 'Noida Dev Community',
    city: 'Noida',
    state: 'Uttar Pradesh',
    mode: 'OFFLINE',
    description: 'Weekend student sprint in Noida.',
  });
  assert.equal(ncr.level, 'REGIONAL');
  assert.equal(ncr.scope, 'NEAR_COLLEGE');

  const nit = classifyHackathon({
    title: 'HACK 6.0',
    organizer: 'NIT Hamirpur',
    venue: 'NIT Hamirpur, Himachal Pradesh, India',
    mode: 'OFFLINE',
    description: 'National hackathon covering FinTech and Cybersecurity.',
  });
  assert.equal(nit.level, 'NATIONAL');
  assert.equal(nit.scope, 'OTHER_CITY');
  assert.equal(nit.city, 'Hamirpur');
  assert.equal(nit.state, 'Himachal Pradesh');
  assert.ok(nit.tracks.includes('FinTech'));
  assert.ok(nit.tracks.includes('Cybersecurity'));
});

test('inferCityAndState and extractTracks provide sensible fallbacks', () => {
  const loc = inferCityAndState({
    organizer: 'LNMIIT, Jaipur',
    mode: 'HYBRID',
  });
  assert.equal(loc.city, 'Jaipur');
  assert.equal(loc.state, 'Rajasthan');

  const tracks = extractTracks({
    title: 'General Campus Build',
    description: 'Open ended software sprint for college students.',
  });
  assert.deepEqual(tracks, ['Open Innovation']);
});
