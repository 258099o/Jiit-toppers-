ALTER TABLE "Resource"
  ADD COLUMN "submissionId" TEXT,
  ADD COLUMN "checksum" TEXT,
  ADD COLUMN "duplicateFlag" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "ResourceSubmission" (
  "id" TEXT NOT NULL,
  "uploaderId" TEXT NOT NULL,
  "subjectName" TEXT NOT NULL,
  "semester" INTEGER NOT NULL,
  "category" "ResourceType" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ResourceSubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ResourceSubmission_uploaderId_fkey"
    FOREIGN KEY ("uploaderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ResourceReport" (
  "id" TEXT NOT NULL,
  "resourceId" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "resolvedAt" TIMESTAMP(3),
  "reviewedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ResourceReport_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ResourceReport_resourceId_fkey"
    FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ResourceReport_reporterId_fkey"
    FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "Resource"
  ADD CONSTRAINT "Resource_submissionId_fkey"
  FOREIGN KEY ("submissionId") REFERENCES "ResourceSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Resource_submissionId_idx" ON "Resource"("submissionId");
CREATE INDEX "Resource_checksum_idx" ON "Resource"("checksum");
CREATE INDEX "Resource_status_duplicateFlag_createdAt_idx" ON "Resource"("status", "duplicateFlag", "createdAt");
CREATE INDEX "ResourceSubmission_uploaderId_createdAt_idx" ON "ResourceSubmission"("uploaderId", "createdAt");
CREATE INDEX "ResourceSubmission_semester_subjectName_category_idx" ON "ResourceSubmission"("semester", "subjectName", "category");
CREATE INDEX "ResourceReport_resourceId_createdAt_idx" ON "ResourceReport"("resourceId", "createdAt");
CREATE INDEX "ResourceReport_reporterId_createdAt_idx" ON "ResourceReport"("reporterId", "createdAt");
CREATE INDEX "ResourceReport_resolvedAt_createdAt_idx" ON "ResourceReport"("resolvedAt", "createdAt");

-- New metadata tables are server-accessed only, matching the existing deny-by-default policy.
ALTER TABLE "ResourceSubmission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ResourceReport" ENABLE ROW LEVEL SECURITY;
