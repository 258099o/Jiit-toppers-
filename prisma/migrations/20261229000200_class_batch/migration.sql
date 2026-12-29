-- A student's class batch (like "B7"), and timetables shared with that batch. Additive: no existing row changes.
-- AlterTable
ALTER TABLE "User" ADD COLUMN "batch" VARCHAR(8);

-- CreateTable
CREATE TABLE "BatchTimetable" (
    "userId" TEXT NOT NULL,
    "campus" VARCHAR(8) NOT NULL,
    "semester" INTEGER NOT NULL,
    "batch" VARCHAR(8) NOT NULL,
    "slots" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BatchTimetable_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "BatchTimetable_campus_semester_batch_updatedAt_idx" ON "BatchTimetable"("campus", "semester", "batch", "updatedAt");

-- AddForeignKey
ALTER TABLE "BatchTimetable" ADD CONSTRAINT "BatchTimetable_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BatchTimetable" ENABLE ROW LEVEL SECURITY;
