-- Retry protection that works without Redis. Additive only.
-- CreateTable
CREATE TABLE "IdempotencyRecord" (
    "key" VARCHAR(64) NOT NULL,
    "token" VARCHAR(36) NOT NULL,
    "requestHash" VARCHAR(128) NOT NULL,
    "status" INTEGER,
    "body" JSONB,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IdempotencyRecord_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "IdempotencyRecord_expiresAt_idx" ON "IdempotencyRecord"("expiresAt");


ALTER TABLE "IdempotencyRecord" ENABLE ROW LEVEL SECURITY;
