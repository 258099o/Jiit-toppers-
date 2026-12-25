-- The TeacherCabin table is introduced by the preceding 20261226000100 migration.
-- Keep its RLS activation after table creation so a clean migration replay succeeds.
ALTER TABLE "TeacherCabin" ENABLE ROW LEVEL SECURITY;
