-- A trusted student whose shared links are listed without waiting for review.
-- Additive: no existing row changes.
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'CONTRIBUTOR' BEFORE 'MODERATOR';
