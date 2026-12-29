-- own_rows checks whose row it is, not what it points to. Foreign keys are checked as the
-- table owner, so without this a student could attach their own grade to someone else's
-- subject, term or import and learn that it exists. Each subquery runs as the student,
-- so it finds only their own rows. Reading is unchanged.
DROP POLICY IF EXISTS own_links ON "StudentSubject";
CREATE POLICY own_links ON "StudentSubject" AS RESTRICTIVE TO jt_student USING (true)
  WITH CHECK (EXISTS (SELECT 1 FROM "AcademicTerm" term WHERE term."id" = "StudentSubject"."termId"));

DROP POLICY IF EXISTS own_links ON "AcademicImport";
CREATE POLICY own_links ON "AcademicImport" AS RESTRICTIVE TO jt_student USING (true)
  WITH CHECK ("termId" IS NULL OR EXISTS (SELECT 1 FROM "AcademicTerm" term WHERE term."id" = "AcademicImport"."termId"));

DROP POLICY IF EXISTS own_links ON "GradeRecord";
CREATE POLICY own_links ON "GradeRecord" AS RESTRICTIVE TO jt_student USING (true)
  WITH CHECK (
    EXISTS (SELECT 1 FROM "StudentSubject" subject WHERE subject."id" = "GradeRecord"."studentSubjectId" AND subject."termId" = "GradeRecord"."termId")
    AND ("importId" IS NULL OR EXISTS (SELECT 1 FROM "AcademicImport" source WHERE source."id" = "GradeRecord"."importId"))
  );

DROP POLICY IF EXISTS own_links ON "AttendanceSnapshot";
CREATE POLICY own_links ON "AttendanceSnapshot" AS RESTRICTIVE TO jt_student USING (true)
  WITH CHECK (
    EXISTS (SELECT 1 FROM "StudentSubject" subject WHERE subject."id" = "AttendanceSnapshot"."studentSubjectId" AND subject."termId" = "AttendanceSnapshot"."termId")
    AND ("importId" IS NULL OR EXISTS (SELECT 1 FROM "AcademicImport" source WHERE source."id" = "AttendanceSnapshot"."importId"))
  );
