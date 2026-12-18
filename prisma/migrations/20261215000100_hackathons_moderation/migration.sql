-- CreateEnum
CREATE TYPE "HackathonModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "HackathonSourceKind" AS ENUM ('CURATED', 'STUDENT_REQUEST', 'SYSTEM_REQUEST');

-- CreateTable
CREATE TABLE "Hackathon" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "organizer" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "registrationDeadline" TEXT NOT NULL,
    "eventStartDate" TEXT NOT NULL,
    "eventEndDate" TEXT NOT NULL,
    "teamMin" INTEGER NOT NULL,
    "teamMax" INTEGER NOT NULL,
    "prizePool" TEXT NOT NULL,
    "tracks" TEXT[],
    "url" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "moderationStatus" "HackathonModerationStatus" NOT NULL DEFAULT 'PENDING',
    "sourceKind" "HackathonSourceKind" NOT NULL DEFAULT 'STUDENT_REQUEST',
    "urlCheckStatus" TEXT NOT NULL DEFAULT 'UNCHECKED',
    "submittedById" TEXT,
    "submittedByName" TEXT,
    "submittedByEmail" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Hackathon_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Hackathon_moderationStatus_eventEndDate_idx" ON "Hackathon"("moderationStatus", "eventEndDate");

-- CreateIndex
CREATE INDEX "Hackathon_submittedById_idx" ON "Hackathon"("submittedById");

-- CreateIndex
CREATE INDEX "Hackathon_reviewedById_idx" ON "Hackathon"("reviewedById");

-- AddForeignKey
ALTER TABLE "Hackathon" ADD CONSTRAINT "Hackathon_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hackathon" ADD CONSTRAINT "Hackathon_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Deny direct client access until authenticated, ownership-aware policies exist.
ALTER TABLE "Hackathon" ENABLE ROW LEVEL SECURITY;
