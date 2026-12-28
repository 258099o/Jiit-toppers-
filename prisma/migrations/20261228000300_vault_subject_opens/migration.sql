-- How often each subject is opened per day, for "Popular this week". No student is recorded. Additive only.
-- CreateTable
CREATE TABLE "VaultSubjectOpen" (
    "day" DATE NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "opens" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "VaultSubjectOpen_pkey" PRIMARY KEY ("day","slug")
);

ALTER TABLE "VaultSubjectOpen" ENABLE ROW LEVEL SECURITY;
