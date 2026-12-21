-- Run this once in the Supabase SQL Editor.
-- The bucket is private. Uploads are scoped to the authenticated user's UUID folder.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'academic-resources',
  'academic-resources',
  false,
  20971520,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 20971520,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "resource_upload_own_folder" ON storage.objects;
CREATE POLICY "resource_upload_own_folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'academic-resources'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "resource_read_approved_or_admin" ON storage.objects;
CREATE POLICY "resource_read_approved_or_admin"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'academic-resources'
  AND (
    EXISTS (
      SELECT 1
      FROM public."Resource" r
      JOIN public."User" u ON u."id" = r."uploaderId"
      WHERE r."storageKey" = name
        AND u."authProviderId" = auth.uid()::text
        AND u."role" = 'ADMIN'
    )
    OR EXISTS (
      SELECT 1 FROM public."Resource" r
      WHERE r."storageKey" = name AND r."status" = 'APPROVED'
    )
  )
);

DROP POLICY IF EXISTS "resource_delete_own_or_admin" ON storage.objects;
CREATE POLICY "resource_delete_own_or_admin"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'academic-resources'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public."User" u
      WHERE u."authProviderId" = auth.uid()::text AND u."role" = 'ADMIN'
    )
  )
);
