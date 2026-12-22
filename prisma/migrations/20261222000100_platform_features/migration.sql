-- CreateEnum
CREATE TYPE "DiscussionCategory" AS ENUM ('QUESTION', 'DISCUSSION', 'PROJECT', 'RESOURCE');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('REPLY', 'ACCEPTED_ANSWER', 'MODERATION', 'ANNOUNCEMENT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "JobKind" AS ENUM ('INTERNSHIP', 'FULL_TIME');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('WISHLIST', 'APPLIED', 'ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "OpportunityKind" AS ENUM ('INTERNSHIP', 'FULL_TIME', 'CAREER_ANNOUNCEMENT');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "bio" TEXT,
ADD COLUMN     "currentSemester" INTEGER;

-- AlterTable
ALTER TABLE "Exam" ADD COLUMN     "semester" INTEGER,
ADD COLUMN     "status" "AnnouncementStatus" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "subjectLabel" TEXT;

-- AlterTable
ALTER TABLE "PlacementExperience" ADD COLUMN     "outcome" TEXT,
ADD COLUMN     "rejectionNote" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "role" TEXT,
ADD COLUMN     "year" INTEGER;

-- AlterTable
ALTER TABLE "CampusEvent" ADD COLUMN     "category" TEXT,
ADD COLUMN     "status" "AnnouncementStatus" NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable
ALTER TABLE "Discussion" ADD COLUMN     "acceptedReplyId" TEXT,
ADD COLUMN     "category" "DiscussionCategory" NOT NULL DEFAULT 'DISCUSSION',
ADD COLUMN     "hiddenReason" TEXT,
ADD COLUMN     "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "DiscussionReply" ADD COLUMN     "hiddenReason" TEXT;

-- CreateTable
CREATE TABLE "Club" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "websiteUrl" TEXT,
    "instagramUrl" TEXT,
    "sourceUrl" TEXT,
    "sourceCheckedAt" TIMESTAMP(3),
    "trust" "DataTrust" NOT NULL DEFAULT 'COMMUNITY',
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Club_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Opportunity" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "kind" "OpportunityKind" NOT NULL,
    "description" TEXT,
    "eligibility" TEXT,
    "location" TEXT,
    "deadline" TIMESTAMP(3),
    "applyUrl" TEXT,
    "sourceLabel" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "sourceCheckedAt" TIMESTAMP(3) NOT NULL,
    "trust" "DataTrust" NOT NULL DEFAULT 'VERIFIED',
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'PUBLISHED',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Opportunity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscussionReport" (
    "id" TEXT NOT NULL,
    "discussionId" TEXT,
    "replyId" TEXT,
    "reporterId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscussionReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreference" (
    "userId" TEXT NOT NULL,
    "dashboardWidgets" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notifyReplies" BOOLEAN NOT NULL DEFAULT true,
    "notifyModeration" BOOLEAN NOT NULL DEFAULT true,
    "notifyAnnouncements" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPreference_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "JobApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "kind" "JobKind" NOT NULL DEFAULT 'INTERNSHIP',
    "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "location" TEXT,
    "url" TEXT,
    "deadline" TIMESTAMP(3),
    "appliedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeVersion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "notes" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResumeVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Club_name_key" ON "Club"("name");

-- CreateIndex
CREATE INDEX "Club_status_category_idx" ON "Club"("status", "category");

-- CreateIndex
CREATE INDEX "Opportunity_status_kind_deadline_idx" ON "Opportunity"("status", "kind", "deadline");

-- CreateIndex
CREATE INDEX "DiscussionReport_resolvedAt_createdAt_idx" ON "DiscussionReport"("resolvedAt", "createdAt");

-- CreateIndex
CREATE INDEX "DiscussionReport_discussionId_idx" ON "DiscussionReport"("discussionId");

-- CreateIndex
CREATE INDEX "DiscussionReport_replyId_idx" ON "DiscussionReport"("replyId");

-- CreateIndex
CREATE INDEX "DiscussionReport_reporterId_createdAt_idx" ON "DiscussionReport"("reporterId", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "JobApplication_userId_status_updatedAt_idx" ON "JobApplication"("userId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "ResumeVersion_userId_createdAt_idx" ON "ResumeVersion"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Exam_status_startsAt_idx" ON "Exam"("status", "startsAt");

-- CreateIndex
CREATE INDEX "CampusEvent_status_startsAt_idx" ON "CampusEvent"("status", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "Discussion_acceptedReplyId_key" ON "Discussion"("acceptedReplyId");

-- CreateIndex
CREATE INDEX "Discussion_isHidden_category_lastActivityAt_idx" ON "Discussion"("isHidden", "category", "lastActivityAt");

-- AddForeignKey
ALTER TABLE "Discussion" ADD CONSTRAINT "Discussion_acceptedReplyId_fkey" FOREIGN KEY ("acceptedReplyId") REFERENCES "DiscussionReply"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscussionReport" ADD CONSTRAINT "DiscussionReport_discussionId_fkey" FOREIGN KEY ("discussionId") REFERENCES "Discussion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscussionReport" ADD CONSTRAINT "DiscussionReport_replyId_fkey" FOREIGN KEY ("replyId") REFERENCES "DiscussionReply"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscussionReport" ADD CONSTRAINT "DiscussionReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeVersion" ADD CONSTRAINT "ResumeVersion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Backfill activity ordering for existing threads (non-destructive)
UPDATE "Discussion" SET "lastActivityAt" = "createdAt";

-- Deny-by-default Row Level Security. The app reaches these tables only
-- through the server-side Prisma connection; no anon/authenticated policies.
ALTER TABLE "Club" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Opportunity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DiscussionReport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserPreference" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "JobApplication" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ResumeVersion" ENABLE ROW LEVEL SECURITY;
