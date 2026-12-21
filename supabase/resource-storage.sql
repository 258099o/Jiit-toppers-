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

-- SECURITY DEFINER helpers let storage policies safely inspect tables protected by RLS.
CREATE OR REPLACE FUNCTION public.is_resource_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public."User" u
    WHERE u."authProviderId" = auth.uid()::text AND u."role" = 'ADMIN'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_read_resource_object(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_resource_admin()
    OR (storage.foldername(object_name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM public."Resource" r
      WHERE r."storageKey" = object_name AND r."status" = 'APPROVED'
    );
$$;

REVOKE ALL ON FUNCTION public.is_resource_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_read_resource_object(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_resource_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_read_resource_object(text) TO authenticated;

DROP POLICY IF EXISTS "resource_read_approved_or_admin" ON storage.objects;
CREATE POLICY "resource_read_approved_or_admin"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'academic-resources'
  AND public.can_read_resource_object(name)
);

CREATE OR REPLACE FUNCTION public.can_delete_resource_object(object_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_resource_admin()
    OR (
      (storage.foldername(object_name))[1] = auth.uid()::text
      AND (
        NOT EXISTS (SELECT 1 FROM public."Resource" r WHERE r."storageKey" = object_name)
        OR EXISTS (
          SELECT 1
          FROM public."Resource" r
          JOIN public."User" u ON u."id" = r."uploaderId"
          WHERE r."storageKey" = object_name
            AND r."status" = 'PENDING'
            AND u."authProviderId" = auth.uid()::text
        )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.can_delete_resource_object(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_delete_resource_object(text) TO authenticated;

DROP POLICY IF EXISTS "resource_delete_own_or_admin" ON storage.objects;
CREATE POLICY "resource_delete_own_or_admin"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'academic-resources'
  AND public.can_delete_resource_object(name)
);
