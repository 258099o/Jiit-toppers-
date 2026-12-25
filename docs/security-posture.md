# Security posture and remaining database hardening

## Verified database RLS state (2026-12-25)

The Neon project was inspected read-only. The SQL inspection found:

- The current database role is `neondb_owner`.
- That role has `BYPASSRLS = true` and owns all 35 public tables.
- 31 application tables have row-level security enabled, but none has a PostgreSQL row policy.
- `RoomShare`, `TeacherCabin`, and `UserSyncItem` have RLS disabled.
- The remaining internal migration table is not an application data table.

**Important:** enabling RLS without policies is not sufficient protection for a connection that uses a table-owner or `BYPASSRLS` role. In this observed connection context, PostgreSQL RLS does not constrain queries executed as `neondb_owner`. The application's API authentication, authorization, ownership filters, and server-only database access remain the effective controls. Do not describe the current RLS migrations as tenant isolation.

## Safe next step for database isolation

Before enforcing RLS, create and validate a dedicated least-privilege runtime database role that does not own tables and does not have `BYPASSRLS`. Then:

1. Map each Prisma model to its access pattern and owner key (for example `userId`, `uploaderId`, `authorId`, or a public-read/moderator-write rule).
2. Define explicit policies for SELECT, INSERT, UPDATE, and DELETE. Include both `USING` and `WITH CHECK` where appropriate.
3. Set a transaction-local authenticated application user identifier on every database transaction/connection and bind policies to that setting. Avoid session-scoped identity on pooled connections.
4. Run cross-user isolation tests against the non-owner runtime role, including reads, inserts, updates, deletes, and relation-based access.
5. Switch the application connection string only after those tests pass and a rollback path is prepared.

This needs a dedicated runtime role and a connection configuration change. Do not apply broad permissive policies or change the live role in an unreviewed migration.

## Other verified limitations

- Redis-backed rate limits are shared only when both Upstash REST secrets are configured. Without them, the current fallback is process-local memory; that is not distributed protection.
- Health checks report cache connectivity separately and do not claim that a configured auth provider has been end-to-end authenticated.
- Database backup validation checks the custom-format archive and the CI restore workflow tests restoreability in a disposable PostgreSQL instance. This is not a substitute for Neon PITR or an independently stored off-site copy.
- Provider-managed authentication remains the source of truth. Password hashing and MFA must be configured with the auth provider; do not add a second password store to the application.

## Release safety

Database role changes, production migrations, connection-string rotation, and production deployment promotion are release operations. Keep them separate from preview builds and run them only with an approved rollback plan.
