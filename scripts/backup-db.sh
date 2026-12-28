#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL environment variable is required." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/jiit-toppers-${TIMESTAMP}.dump"

mkdir -p "$BACKUP_DIR"

echo "Creating compressed PostgreSQL backup at ${OUT_FILE}..."
pg_dump --format=custom --compress=9 --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$OUT_FILE"

if [[ ! -s "$OUT_FILE" ]]; then
  echo "ERROR: Backup output file is empty." >&2
  exit 1
fi

# Validate the custom-format archive index before it can be uploaded as a backup.
pg_restore --list "$OUT_FILE" > "${OUT_FILE}.toc"
if [[ ! -s "${OUT_FILE}.toc" ]]; then
  echo "ERROR: pg_restore could not read the backup archive." >&2
  exit 1
fi
rm "${OUT_FILE}.toc"
sha256sum "$OUT_FILE" > "${OUT_FILE}.sha256"
echo "Backup succeeded and archive index validated: $(du -h "$OUT_FILE" | cut -f1)"

find "$BACKUP_DIR" -name "jiit-toppers-*.dump" -type f -mtime "+${KEEP_DAYS}" -print0 | while IFS= read -r -d '' old_backup; do
  rm -f "$old_backup" "${old_backup}.sha256"
done
