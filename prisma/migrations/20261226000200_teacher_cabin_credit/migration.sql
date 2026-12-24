-- Lets a student choose whether their name is shown on a cabin they added. Additive only.
ALTER TABLE "TeacherCabin" ADD COLUMN "showCredit" BOOLEAN NOT NULL DEFAULT true;
