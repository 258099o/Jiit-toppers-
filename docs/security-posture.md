# Security posture

## One student cannot read another's records

Three things have to agree before a private row is returned:

1. The route checks who is signed in (`guard` in `lib/http/api.ts`).
2. The query filters by that student's id.
3. The database refuses any other student's rows, even if step 2 is forgotten.

Step 3 works like this. `lib/db/as-student.ts` opens a transaction, names the student in
`app.current_user_id` and switches to the role `jt_student`. That role cannot sign in, does not
bypass row-level security, and has access to these tables only, each with the policy `own_rows`:

`AcademicTerm`, `StudentSubject`, `AcademicImport`, `GradeRecord`, `AttendanceSnapshot`,
`UserPreference`, `UserSyncItem`, `Notification`, `JobApplication`, `ResumeVersion`, `RoomShare`,
`BatchTimetable`, `VaultVote`.

Both settings are local to the transaction, so nothing is left on a pooled connection.
The migration is `20261229000300_student_rows`. It must be applied before the code that uses it.

- `studentDb(userId)` runs each query this way. `asStudent(userId, tx => ...)` runs several together.
- `tests/platform-enhancements.test.mjs` fails if new code reaches these tables another way. The few
  reads that are meant to cross students are listed there: batch timetables, free rooms, vote totals
  and announcements.
- `e2e/privacy.spec.mjs` tries to read, change, delete, plant and hand over another student's rows on
  a real database.

**What this does not cover.** The site still connects as the database owner and uses that role for
everything else: accounts, community posts, moderation, the vault and admin work. Those tables have
row-level security on with no policy, which stops other roles but not the owner. There, the checks in
the code are the control. Giving the site a login of its own that is not the owner would close that gap.

## Other verified limitations

- Redis-backed rate limits are shared only when both Upstash REST secrets are configured. Without them, the current fallback is process-local memory; that is not distributed protection.
- Health checks report cache connectivity separately and do not claim that a configured auth provider has been end-to-end authenticated.
- Database backup validation checks the custom-format archive and the CI restore workflow tests restoreability in a disposable PostgreSQL instance. This is not a substitute for Neon PITR or an independently stored off-site copy.
- Provider-managed authentication remains the source of truth. Password hashing and MFA must be configured with the auth provider; do not add a second password store to the application.

## Release safety

Database role changes, production migrations, connection-string rotation, and production deployment promotion are release operations. Keep them separate from preview builds and run them only with an approved rollback plan.
