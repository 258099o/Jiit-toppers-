# Resource library setup

The community resource library stores Google Drive / Google Docs URLs as resource metadata in the existing PostgreSQL database. It does not upload files to Supabase Storage and does not require a Storage bucket or service-role key.

## Submission and moderation

1. A signed-in student submits one or more resource titles and HTTPS Google Drive / Google Docs links, along with semester, subject and category.
2. Each link is saved as a pending resource under one grouped submission. The uploader's name is displayed once for the group.
3. Only users whose Prisma User.role is ADMIN can approve or reject resources.
4. Approved links become visible to other signed-in students. Pending links are visible to admins for review and to their submitter as submission metadata; only admins can open pending links from the admin view.
5. Students should set Google Drive sharing to **Anyone with the link – Viewer** before submitting. The app validates the link's HTTPS scheme and Google Drive / Google Docs hostname; it does not fetch the URL server-side.

## Database and environment

The existing Resource.sourceUrl column stores the Google Drive URL. No additional schema migration is required for this link-based change.

The app continues to use its existing:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- DATABASE_URL

Apply any previously unapplied project migrations as part of the normal deployment process. Do not run migrations against a shared database until its target and backup/approval are confirmed.

## Verify locally

Run npm run db:validate, npm run typecheck, npm run lint and npm run build.

Test with a student account by submitting a Google Drive link. Then test with an account whose Prisma User.role is ADMIN to review, approve or reject it. Confirm that a second student can open the resource only after approval.
