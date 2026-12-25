-- The earlier 20261225000300 migration creates the same columns and index.
-- Keep this migration compatible with databases where those objects already exist.
ALTER TABLE "ResourceSubmission"
  ADD COLUMN IF NOT EXISTS "idempotencyKey" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "requestHash" CHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS "ResourceSubmission_uploaderId_idempotencyKey_key"
  ON "ResourceSubmission"("uploaderId", "idempotencyKey");
