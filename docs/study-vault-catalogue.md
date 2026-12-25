# Study Vault catalogue integration

This integration reads **approved, manually curated** academic resource links from the private `Jiit-toppers/study-vault` repository. No files or GitHub credentials are sent to students.

## Private repository format

In `study-vault`, keep a single JSON file at `catalog/resources.json`:

```json
{
  "version": 1,
  "resources": [
    {
      "id": "maths-sem1-unit1",
      "title": "Calculus Unit 1 notes",
      "semester": 1,
      "subjectName": "Mathematics",
      "category": "NOTE",
      "url": "https://drive.google.com/file/d/REPLACE_WITH_ACTUAL_FILE_ID/view",
      "uploaderName": "Student name"
    }
  ]
}
```

The file should contain **approved resources only**. The sample URL above is a placeholder, not a real resource. The `id` is stable and unique. Keep names voluntarily supplied for display; do not include email addresses, roll numbers, private Drive file IDs for pending files, or access tokens. Actual resources remain on Google Drive and should have appropriate viewer permissions.

## Website configuration

Server-only environment variables:

- `STUDY_VAULT_GITHUB_TOKEN` — fine-grained read-only GitHub token with **Contents: Read** access to `Jiit-toppers/study-vault` only.
- `STUDY_VAULT_GITHUB_REF` — optional branch or commit, default `main`.

The website's `GET /api/resources/catalog` endpoint reads and validates `catalog/resources.json` through GitHub API, caches it server-side for five minutes, and exposes only the approved catalogue data. It never returns the GitHub token. No Supabase storage is involved.

If the catalogue is unavailable, the route returns `503` rather than exposing private repository information or silently treating an outage as an empty catalogue. Pending submissions and moderation continue through the existing authenticated database endpoints until the approval-to-catalogue workflow is built.

## Important operational step

Admin approval in the existing database does **not automatically publish into the private GitHub JSON**. An authorised admin must add the reviewed public-viewer Drive link and credit to the private repository. This prevents user-supplied uploads from bypassing the curated catalogue.

Do not enable automatic publishing or merge this prototype without a full authenticated student/admin test, GitHub token setup, Drive folder verification, and a production build.
