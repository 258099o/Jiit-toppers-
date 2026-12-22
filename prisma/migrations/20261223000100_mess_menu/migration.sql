-- Mess menus: one row per mess per week, published by moderators. Additive only.
-- CreateTable
CREATE TABLE "MessMenu" (
    "id" TEXT NOT NULL,
    "mess" TEXT NOT NULL,
    "weekStart" DATE NOT NULL,
    "menu" JSONB NOT NULL,
    "notes" TEXT,
    "sourceLabel" TEXT,
    "sourceUrl" TEXT,
    "trust" "DataTrust" NOT NULL DEFAULT 'COMMUNITY',
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'PUBLISHED',
    "campusId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessMenu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MessMenu_status_weekStart_idx" ON "MessMenu"("status", "weekStart");

-- CreateIndex
CREATE INDEX "MessMenu_campusId_idx" ON "MessMenu"("campusId");

-- CreateIndex
CREATE INDEX "MessMenu_createdById_idx" ON "MessMenu"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "MessMenu_mess_weekStart_key" ON "MessMenu"("mess", "weekStart");

-- AddForeignKey
ALTER TABLE "MessMenu" ADD CONSTRAINT "MessMenu_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMenu" ADD CONSTRAINT "MessMenu_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Deny-by-default Row Level Security. The app reaches this table only through
-- the server-side Prisma connection; no anon/authenticated policies.
ALTER TABLE "MessMenu" ENABLE ROW LEVEL SECURITY;
