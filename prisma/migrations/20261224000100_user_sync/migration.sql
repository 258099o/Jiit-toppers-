-- Per-account copies of a student's own tool data (timetable, planners). Additive only.
-- CreateTable
CREATE TABLE "UserSyncItem" (
    "userId" TEXT NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserSyncItem_pkey" PRIMARY KEY ("userId","key")
);

-- AddForeignKey
ALTER TABLE "UserSyncItem" ADD CONSTRAINT "UserSyncItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
