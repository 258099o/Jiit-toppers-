-- Private records are read and written as jt_student, a role that can only see
-- rows belonging to the student named in app.current_user_id for that transaction.
-- Nobody can sign in as it: the site switches to it with set_config('role', ..., true).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'jt_student') THEN
    CREATE ROLE jt_student NOLOGIN NOINHERIT;
  END IF;
END
$$;
GRANT jt_student TO CURRENT_USER WITH INHERIT FALSE, SET TRUE;

DO $$
DECLARE
  private_table text;
BEGIN
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO jt_student', current_schema());
  FOREACH private_table IN ARRAY ARRAY[
    'AcademicTerm', 'StudentSubject', 'AcademicImport', 'GradeRecord', 'AttendanceSnapshot',
    'UserPreference', 'UserSyncItem', 'Notification', 'JobApplication', 'ResumeVersion',
    'RoomShare', 'BatchTimetable', 'VaultVote'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', private_table);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO jt_student', private_table);
    EXECUTE format('DROP POLICY IF EXISTS own_rows ON %I', private_table);
    EXECUTE format(
      'CREATE POLICY own_rows ON %I TO jt_student USING ("userId" = (SELECT current_setting(''app.current_user_id'', true))) WITH CHECK ("userId" = (SELECT current_setting(''app.current_user_id'', true)))',
      private_table
    );
  END LOOP;
END
$$;
