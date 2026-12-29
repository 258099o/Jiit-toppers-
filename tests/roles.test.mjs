import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, ROLE_INFO, atLeast, roleChangeProblem } from '../lib/auth/roles.mjs';
import { profileUpdateSchema, roleChangeSchema } from '../lib/validation/platform.mjs';

test('each role includes the ones before it, and an unknown role has none', () => {
  assert.equal(atLeast('CONTRIBUTOR', 'MODERATOR'), false);
  assert.equal(atLeast('MODERATOR', 'CONTRIBUTOR'), true);
  assert.equal(atLeast('ADMIN', 'ADMIN'), true);
  assert.equal(atLeast('OWNER', 'STUDENT'), false);
  assert.deepEqual(Object.keys(ROLE_INFO), [...ROLES]);
});

test('only an admin changes roles, and never their own', () => {
  const admin = { id: 'a', role: 'ADMIN' };
  assert.equal(roleChangeProblem(admin, { id: 'b' }, 'MODERATOR'), null);
  assert.equal(roleChangeProblem(admin, { id: 'a' }, 'STUDENT'), 'OWN_ROLE');
  assert.equal(roleChangeProblem(admin, { id: 'b' }, 'OWNER'), 'INVALID_ROLE');
  assert.equal(roleChangeProblem({ id: 'm', role: 'MODERATOR' }, { id: 'b' }, 'MODERATOR'), 'FORBIDDEN');
});

test('a role cannot be slipped into a profile update, and campus is one of the two', () => {
  assert.equal(profileUpdateSchema.safeParse({ role: 'ADMIN' }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ campusCode: '62' }).success, true);
  assert.equal(profileUpdateSchema.safeParse({ campusCode: '99' }).success, false);
  assert.equal(roleChangeSchema.safeParse({ role: 'CONTRIBUTOR', id: 'x' }).success, false);
});
