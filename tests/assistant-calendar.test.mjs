import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarAnswer } from '../lib/assistant/calendar-answers.mjs';

const today = '2026-12-22';

test('answers holiday and break questions from the JIIT calendar', () => {
  assert.match(calendarAnswer('When is the next holiday?', today), /Christmas.*25 Dec 2026.*in 3 days/);
  assert.match(calendarAnswer('next break?', today), /Winter vacation.*happening now/);
  assert.match(calendarAnswer('when is holi', today), /Holi is a JIIT holiday on Mon, 22 Mar 2027/);
});

test('answers exam questions', () => {
  assert.match(calendarAnswer('When is T1?', today), /Mid Term examinations.*1 Mar 2027/);
  assert.match(calendarAnswer('When is Mid Term?', today), /Mid Term examinations.*1 Mar 2027/);
  assert.match(calendarAnswer('end sem exams date', today), /End-semester examinations.*14 May 2027/);
  assert.match(calendarAnswer('results kab aayenge', today), /results/i);
});

test('ignores questions that are not about dates', () => {
  assert.equal(calendarAnswer('how do I calculate sgpa', today), null);
  assert.equal(calendarAnswer('is my password stored', today), null);
});
