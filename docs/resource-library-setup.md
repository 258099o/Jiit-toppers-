# Resource library setup

The resource library uses the existing Supabase Auth connection, Prisma/PostgreSQL metadata, and a private Supabase Storage bucket.

## 1. Apply the database migration

From the project root, run:

```bash
npx prisma migrate deploy
npx prisma generate
```

For local development against a disposable/local database, use `npx prisma migrate dev` instead.

## 2. Configure private file storage

Open the Supabase project SQL Editor and run the complete contents of `supabase/resource-storage.sql`.

This creates the private `academic-resources` bucket with a 20 MB per-file limit and policies that:
- allow authenticated students to upload only into their own auth-UUID folder;
- allow signed-in students to read approved resources;
- allow admins to preview pending resources and delete stored files;
- prevent public/anonymous access.

## 3. Required environment

The app already uses these public Supabase settings for sign-in and browser uploads:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `DATABASE_URL`

No service-role key is required by this implementation. Do not expose a service-role key in a `NEXT_PUBLIC_*` variable.

## 4. Verify locally

```bash
npm run db:validate
npm run typecheck
npm run lint
npm run build
```

Sign in with a student account, submit a few supported files, then sign in with an account whose Prisma `User.role` is `ADMIN` to approve/reject files and review reports.
