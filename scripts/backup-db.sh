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

if [[ -s "$OUT_FILE" ]]; then
  echo "Backup succeeded: $(du -h "$OUT_FILE" | cut -f1)"
else
  echo "ERROR: Backup output file is empty." >&2
  exit 1
fi

find "$BACKUP_DIR" -name "jiit-toppers-*.dump" -type f -mtime "+${KEEP_DAYS}" -delete || true
