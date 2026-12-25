-- Ensure newer tables enforce Row Level Security consistent with earlier tables
-- (denying unauthenticated PostgREST/Supabase client access; server Prisma role owns tables).
ALTER TABLE "UserSyncItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RoomShare" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherCabin" ENABLE ROW LEVEL SECURITY;
