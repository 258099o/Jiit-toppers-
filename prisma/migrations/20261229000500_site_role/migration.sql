-- jt_site holds everything the website needs and nothing more, so the site can sign in
-- with a login that is not the database owner. Nobody can sign in as jt_site itself:
-- the owner creates a login and makes it a member (docs/security-posture.md).
-- Applying this changes nothing for a site that still connects as the owner.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'jt_site') THEN
    CREATE ROLE jt_site NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;
-- The site may become jt_student, but does not have that role's access until it does.
GRANT jt_student TO jt_site WITH INHERIT FALSE, SET TRUE;
GRANT jt_site TO CURRENT_USER WITH INHERIT FALSE, SET TRUE;

DO $$
DECLARE
  name text;
BEGIN
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO jt_site', current_schema());

  -- Public, community, vault and admin data. The code decides who may do what here.
  FOREACH name IN ARRAY ARRAY[
    'User', 'Campus', 'Branch', 'Curriculum', 'CurriculumSubject', 'Subject',
    'Resource', 'ResourceSubmission', 'ResourceReport', 'Exam', 'Company', 'PlacementExperience',
    'Announcement', 'CampusEvent', 'Club', 'Opportunity', 'Discussion', 'DiscussionReply', 'DiscussionReport',
    'Hackathon', 'MessMenu', 'TeacherCabin', 'DriveAccount', 'DriveFolder', 'DriveFile',
    'VaultSubjectOpen', 'IdempotencyRecord'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', name);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO jt_site', name);
    EXECUTE format('DROP POLICY IF EXISTS site_access ON %I', name);
    EXECUTE format('CREATE POLICY site_access ON %I TO jt_site USING (true) WITH CHECK (true)', name);
  END LOOP;

  -- Private tables: only the reads that cross students on purpose (batch timetables,
  -- free rooms, vote totals, who has notices turned on). Everything else needs jt_student.
  FOREACH name IN ARRAY ARRAY['BatchTimetable', 'RoomShare', 'VaultVote', 'UserPreference'] LOOP
    EXECUTE format('GRANT SELECT ON %I TO jt_site', name);
    EXECUTE format('DROP POLICY IF EXISTS site_read ON %I', name);
    EXECUTE format('CREATE POLICY site_read ON %I FOR SELECT TO jt_site USING (true)', name);
  END LOOP;
END
$$;

-- A notice can be sent to any student, but only that student can read it.
GRANT INSERT ON "Notification" TO jt_site;
DROP POLICY IF EXISTS site_send ON "Notification";
CREATE POLICY site_send ON "Notification" FOR INSERT TO jt_site WITH CHECK (true);

-- The audit log can be added to, not rewritten. The one thing that may be removed is a
-- question kept with an answer's rating, when the student who asked deletes their account.
ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON "AuditEvent" TO jt_site;
DROP POLICY IF EXISTS site_read ON "AuditEvent";
CREATE POLICY site_read ON "AuditEvent" FOR SELECT TO jt_site USING (true);
DROP POLICY IF EXISTS site_append ON "AuditEvent";
CREATE POLICY site_append ON "AuditEvent" FOR INSERT TO jt_site WITH CHECK (true);
DROP POLICY IF EXISTS site_erase_questions ON "AuditEvent";
CREATE POLICY site_erase_questions ON "AuditEvent" FOR DELETE TO jt_site USING ("action" LIKE 'assistant.feedback.%');
