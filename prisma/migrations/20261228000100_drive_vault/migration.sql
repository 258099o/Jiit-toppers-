-- Google Drive library for the Study Vault. Additive only: new tables, nothing existing changes.
-- CreateTable
CREATE TABLE "DriveAccount" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "token" TEXT NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "connectedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DriveAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DriveFolder" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "driveId" VARCHAR(128) NOT NULL,
    "name" VARCHAR(300) NOT NULL,
    "autoPublish" BOOLEAN NOT NULL DEFAULT true,
    "cursor" JSONB,
    "runStartedAt" TIMESTAMP(3),
    "leaseUntil" TIMESTAMP(3),
    "lastSyncAt" TIMESTAMP(3),
    "lastError" VARCHAR(60),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DriveFolder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DriveFile" (
    "id" TEXT NOT NULL,
    "folderId" TEXT NOT NULL,
    "driveId" VARCHAR(128) NOT NULL,
    "name" VARCHAR(300) NOT NULL,
    "title" VARCHAR(300) NOT NULL,
    "mimeType" VARCHAR(160) NOT NULL,
    "sizeBytes" BIGINT,
    "path" TEXT NOT NULL,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "campus" VARCHAR(8),
    "branches" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "semester" INTEGER,
    "subject" VARCHAR(120),
    "code" VARCHAR(20),
    "kind" VARCHAR(16) NOT NULL DEFAULT 'OTHER',
    "exam" VARCHAR(12),
    "year" INTEGER,
    "status" VARCHAR(12) NOT NULL DEFAULT 'REVIEW',
    "edited" BOOLEAN NOT NULL DEFAULT false,
    "missingAt" TIMESTAMP(3),
    "driveCreatedAt" TIMESTAMP(3),
    "driveModifiedAt" TIMESTAMP(3),
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DriveFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VaultVote" (
    "userId" TEXT NOT NULL,
    "itemId" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VaultVote_pkey" PRIMARY KEY ("userId","itemId")
);

-- CreateIndex
CREATE UNIQUE INDEX "DriveAccount_email_key" ON "DriveAccount"("email");

-- CreateIndex
CREATE UNIQUE INDEX "DriveFolder_accountId_driveId_key" ON "DriveFolder"("accountId", "driveId");

-- CreateIndex
CREATE UNIQUE INDEX "DriveFile_driveId_key" ON "DriveFile"("driveId");

-- CreateIndex
CREATE INDEX "DriveFile_status_missingAt_idx" ON "DriveFile"("status", "missingAt");

-- CreateIndex
CREATE INDEX "DriveFile_folderId_seenAt_idx" ON "DriveFile"("folderId", "seenAt");

-- CreateIndex
CREATE INDEX "VaultVote_itemId_idx" ON "VaultVote"("itemId");

-- AddForeignKey
ALTER TABLE "DriveFolder" ADD CONSTRAINT "DriveFolder_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "DriveAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DriveFile" ADD CONSTRAINT "DriveFile_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "DriveFolder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VaultVote" ADD CONSTRAINT "VaultVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Server-only tables, like the rest: no direct browser access.
ALTER TABLE "DriveAccount" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DriveFolder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DriveFile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VaultVote" ENABLE ROW LEVEL SECURITY;
