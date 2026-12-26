import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const script = resolve('scripts/backup-db.sh');

function fakePostgresTools(root) {
  const bin = join(root, 'bin');
  mkdirSync(bin);
  const dump = join(bin, 'pg_dump');
  writeFileSync(dump, `#!/bin/sh
out=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --file=*) out=$(echo "$1" | cut -d= -f2-) ;;
    --file) shift; out="$1" ;;
  esac
  shift
done
printf 'test postgres archive' > "$out"
`);
  chmodSync(dump, 0o755);
  const restore = join(bin, 'pg_restore');
  writeFileSync(restore, `#!/bin/sh
[ "$1" = "--list" ] || exit 2
[ -s "$2" ] || exit 3
echo "Archive TOC"
`);
  chmodSync(restore, 0o755);
  return bin;
}

test('backup script creates a non-empty archive and SHA-256 after archive validation', () => {
  const root = mkdtempSync(join(tmpdir(), 'jt-backup-'));
  try {
    const bin = fakePostgresTools(root);
    const backupDir = join(root, 'backups');
    const result = spawnSync('bash', [script], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, DATABASE_URL: 'postgresql://test', BACKUP_DIR: backupDir },
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const files = readdirSync(backupDir);
    const archive = files.find(name => name.endsWith('.dump'));
    assert.ok(archive);
    assert.ok(readFileSync(join(backupDir, archive)).length > 0);
    assert.ok(readFileSync(join(backupDir, `${archive}.sha256`), 'utf8').includes(archive));
    assert.equal(files.some(name => name.endsWith('.toc')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('backup script fails clearly when no database URL is configured', () => {
  const result = spawnSync('bash', [script], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: '' },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /DATABASE_URL environment variable is required/);
});
