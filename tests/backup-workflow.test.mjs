import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const workflow = readFileSync(new URL('../.github/workflows/ops-backup-and-verify.yml', import.meta.url), 'utf8');

/** The shell lines of one step. */
function step(name) {
  const lines = workflow.split('\n');
  const from = lines.findIndex((line, index) => index > lines.indexOf(`      - name: ${name}`) && line === '        run: |') + 1;
  const length = lines.slice(from).findIndex(line => line && !line.startsWith('          '));
  return lines.slice(from, from + length).map(line => line.slice(10)).join('\n');
}

/** Runs the first check with a stand-in for `gh`, as Actions would. */
function gate({ visibility, ...env }) {
  const root = mkdtempSync(join(tmpdir(), 'jt-backup-gate-'));
  try {
    writeFileSync(join(root, 'gh'), `#!/bin/sh\n${visibility === undefined ? 'exit 1' : `echo ${visibility}`}\n`, { mode: 0o755 });
    const result = spawnSync('bash', ['-e', '-c', step('Check that the backup can be made and kept private')], {
      encoding: 'utf8', env: { PATH: `${root}:${process.env.PATH}`, GITHUB_REPOSITORY: 'a/b', GITHUB_OUTPUT: join(root, 'out'), DATABASE_URL: 'set', ...env },
    });
    return { ok: result.status === 0, text: result.stdout };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('a backup is made only where it stays private, and what is missing is named', () => {
  const passphrase = 'a made up phrase for this test';
  assert.equal(gate({ visibility: 'false', BACKUP_PASSPHRASE: passphrase }).ok, true);
  assert.equal(gate({ visibility: 'true' }).ok, true);
  for (const visibility of ['false', undefined]) {
    const open = gate({ visibility });
    assert.equal(open.ok, false);
    assert.match(open.text, /::error::Set BACKUP_PASSPHRASE/);
  }
  assert.match(gate({ visibility: 'false', BACKUP_PASSPHRASE: 'short' }).text, /at least 20 characters/);
  const nothing = gate({ visibility: 'false', DATABASE_URL: '' });
  assert.equal(nothing.ok, false);
  assert.match(nothing.text, /DATABASE_DIRECT_URL[\s\S]*BACKUP_PASSPHRASE/);
});

test('the check runs before anything is read from the database', () => {
  assert.ok(workflow.indexOf('id: ready') < workflow.indexOf('scripts/backup-db.sh'));
  assert.match(step('Encrypt the backup and check that it opens again'), /rm reopened\.dump "\$BACKUP_FILE"/);
});
