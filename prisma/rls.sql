-- PostgreSQL Row-Level Security (RLS) policies for JIIT Toppers.
-- Apply with: psql "$DATABASE_URL" -f prisma/rls.sql
-- Application requests can scope a connection/transaction with:
--   SELECT set_config('app.current_user_id', '<userId>', true);

BEGIN;

-- User profile & preferences
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_self_access ON "User";
CREATE POLICY user_self_access ON "User"
  USING (id = current_setting('app.current_user_id', true))
  WITH CHECK (id = current_setting('app.current_user_id', true));

ALTER TABLE "UserPreference" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_pref_owner ON "UserPreference";
CREATE POLICY user_pref_owner ON "UserPreference"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

ALTER TABLE "UserSyncItem" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_sync_owner ON "UserSyncItem";
CREATE POLICY user_sync_owner ON "UserSyncItem"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

ALTER TABLE "RoomShare" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS room_share_owner ON "RoomShare";
CREATE POLICY room_share_owner ON "RoomShare"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

-- Personal academic records
ALTER TABLE "AcademicTerm" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS academic_term_owner ON "AcademicTerm";
CREATE POLICY academic_term_owner ON "AcademicTerm"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

ALTER TABLE "AcademicSubject" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS academic_subject_owner ON "AcademicSubject";
CREATE POLICY academic_subject_owner ON "AcademicSubject"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

ALTER TABLE "GradeRecord" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_record_owner ON "GradeRecord";
CREATE POLICY grade_record_owner ON "GradeRecord"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

ALTER TABLE "AttendanceSnapshot" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS attendance_snapshot_owner ON "AttendanceSnapshot";
CREATE POLICY attendance_snapshot_owner ON "AttendanceSnapshot"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

-- Career & notifications
ALTER TABLE "JobApplication" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS job_application_owner ON "JobApplication";
CREATE POLICY job_application_owner ON "JobApplication"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

ALTER TABLE "ResumeVersion" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS resume_version_owner ON "ResumeVersion";
CREATE POLICY resume_version_owner ON "ResumeVersion"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notification_owner ON "Notification";
CREATE POLICY notification_owner ON "Notification"
  USING ("userId" = current_setting('app.current_user_id', true))
  WITH CHECK ("userId" = current_setting('app.current_user_id', true));

COMMIT;
