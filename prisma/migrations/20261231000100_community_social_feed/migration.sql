-- Additive: existing posts and replies retain their original categories and roots.
ALTER TYPE "DiscussionCategory" ADD VALUE 'CAMPUS';
ALTER TABLE "DiscussionReply" ADD COLUMN "parentId" TEXT;
ALTER TABLE "DiscussionReply" ADD CONSTRAINT "DiscussionReply_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "DiscussionReply"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "DiscussionReply_parentId_idx" ON "DiscussionReply" ("parentId");

CREATE TABLE "DiscussionVote" (
  "userId" TEXT NOT NULL,
  "discussionId" TEXT NOT NULL,
  "value" INTEGER NOT NULL CHECK ("value" IN (-1, 1)),
  PRIMARY KEY ("userId", "discussionId"),
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY ("discussionId") REFERENCES "Discussion"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DiscussionVote_discussionId_idx" ON "DiscussionVote" ("discussionId");
ALTER TABLE "DiscussionVote" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON "DiscussionVote" TO jt_student;
CREATE POLICY own_rows ON "DiscussionVote" TO jt_student
  USING ("userId" = (SELECT current_setting('app.current_user_id', true)))
  WITH CHECK ("userId" = (SELECT current_setting('app.current_user_id', true)));
GRANT SELECT ON "DiscussionVote" TO jt_site;
CREATE POLICY site_read ON "DiscussionVote" FOR SELECT TO jt_site USING (true);
