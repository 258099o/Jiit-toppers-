ALTER TABLE "ResourceSubmission"
  ADD COLUMN "idempotencyKey" VARCHAR(80),
  ADD COLUMN "requestHash" CHAR(64);

CREATE UNIQUE INDEX "ResourceSubmission_uploaderId_idempotencyKey_key"
  ON "ResourceSubmission"("uploaderId", "idempotencyKey");
