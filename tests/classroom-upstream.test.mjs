import test from 'node:test';
import assert from 'node:assert/strict';
import { readGoogleToken, readClassroomResponse } from '../lib/classroom/upstream.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('only an invalid grant is treated as an expired refresh token', async () => {
  assert.equal(await readGoogleToken(json({ error: 'invalid_grant' }, 400)), null);
  for (const status of [400, 401, 403, 429, 500, 503]) {
    await assert.rejects(readGoogleToken(json({ error: 'temporarily_unavailable' }, status)), /CLASSROOM_TOKEN_REQUEST_FAILED/);
  }
  const token = { access_token: 'test-token', expires_in: 3600 };
  assert.deepEqual(await readGoogleToken(json(token)), token);
  await assert.rejects(readGoogleToken(json({ expires_in: 3600 })), /CLASSROOM_TOKEN_REQUEST_FAILED/);
});

test('Classroom upstream failures cannot be reported as successful empty data', async () => {
  for (const status of [403, 404, 429, 500, 503]) {
    await assert.rejects(readClassroomResponse(json({}, status)), /CLASSROOM_UPSTREAM_FAILED/);
  }
  await assert.rejects(readClassroomResponse(json({}, 401), [401]), /UNAUTHORIZED/);
  assert.equal(await readClassroomResponse(json({}, 403), [403]), null);
  await assert.rejects(readClassroomResponse(json({}, 503), [403]), /CLASSROOM_UPSTREAM_FAILED/);
  assert.deepEqual(await readClassroomResponse(json({ courses: [] })), { courses: [] });
});
