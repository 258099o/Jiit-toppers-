-- Opt-in room use from students' timetables, for the free-room finder. Additive only.
-- CreateTable
CREATE TABLE "RoomShare" (
    "userId" TEXT NOT NULL,
    "campus" VARCHAR(8) NOT NULL,
    "slots" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoomShare_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "RoomShare_campus_idx" ON "RoomShare"("campus");

-- AddForeignKey
ALTER TABLE "RoomShare" ADD CONSTRAINT "RoomShare_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
