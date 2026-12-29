-- A notice can be about one subject: it then shows on that subject's page.
ALTER TABLE "Announcement" ADD COLUMN "subjectLabel" TEXT;
