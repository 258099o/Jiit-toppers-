-- Teacher cabins suggested by students, shown after moderator approval. Additive only.
-- CreateTable
CREATE TABLE "TeacherCabin" (
    "id" TEXT NOT NULL,
    "campus" VARCHAR(8) NOT NULL,
    "teacherKey" VARCHAR(80) NOT NULL,
    "teacherName" VARCHAR(80) NOT NULL,
    "cabin" VARCHAR(80) NOT NULL,
    "submittedById" TEXT NOT NULL,
    "status" "ResourceStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherCabin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeacherCabin_submittedById_campus_teacherKey_key" ON "TeacherCabin"("submittedById", "campus", "teacherKey");

-- CreateIndex
CREATE INDEX "TeacherCabin_campus_status_teacherKey_idx" ON "TeacherCabin"("campus", "status", "teacherKey");

-- CreateIndex
CREATE INDEX "TeacherCabin_status_createdAt_idx" ON "TeacherCabin"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "TeacherCabin" ADD CONSTRAINT "TeacherCabin_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
