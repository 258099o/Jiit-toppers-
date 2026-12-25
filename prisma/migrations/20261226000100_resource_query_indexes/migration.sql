-- Support the Study Vault's global newest-first listing, per-submission status
-- filtering, and duplicate unresolved-report checks without changing query semantics.
CREATE INDEX "ResourceSubmission_createdAt_idx"
  ON "ResourceSubmission"("createdAt" DESC);

CREATE INDEX "Resource_submissionId_status_createdAt_idx"
  ON "Resource"("submissionId", "status", "createdAt");

CREATE INDEX "ResourceReport_resourceId_reporterId_resolvedAt_idx"
  ON "ResourceReport"("resourceId", "reporterId", "resolvedAt");
