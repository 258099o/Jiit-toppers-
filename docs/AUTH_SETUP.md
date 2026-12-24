# Sign-in and database setup

JIIT Toppers uses **Neon** for everything server-side:

- **Neon Postgres** holds the app data, read and written on the server through Prisma.
- **Neon Auth** (managed Better Auth) holds users and sessions in the `neon_auth` schema of the same database.

The browser never talks to the database. Sign-in requests go through the site's own `/api/auth/*` relay, so session cookies are first-party.

## Environment variables

| Variable | Exposure | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Server only | Neon Postgres connection string (pooled) |
| `NEON_AUTH_BASE_URL` | Server only | Neon console > Auth; includes the `/neondb/auth` path |
| `NEON_AUTH_COOKIE_SECRET` | Server only | Random string of 32+ characters (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Browser-visible | Your own Google OAuth client ID (recommended, see below) |
| `NEXT_PUBLIC_COLLEGE_EMAIL_DOMAINS` | Browser-visible | Domains that earn the verified badge, e.g. `jiit.ac.in` |
| `NEXT_PUBLIC_COLLEGE_EMAIL_ONLY` | Browser-visible | `true` to refuse non-college addresses |

Never commit `.env.local`, the database password or the cookie secret, and never give a secret a `NEXT_PUBLIC_` prefix.

## Ways to sign in

1. **Email code.** Neon emails a 6-digit code; the account is created on first sign-in. Everything goes through `/api/auth`, so it works on every network.
2. **Google.** Two modes, chosen automatically:
   - **With `NEXT_PUBLIC_GOOGLE_CLIENT_ID`** (recommended): Google's own button returns a signed ID token, and `/api/auth` exchanges it with Neon for a session. The browser only talks to Google and this site.
   - **Without it**: Neon's redirect flow with Neon's shared development keys. The browser visits `*.neon.tech` twice (before and after Google). Some Indian networks, notably Jio's DNS, refuse to look those addresses up. The sign-in page checks this first and, when blocked, points the student to the email code instead of a "site can't be reached" page.

## Google sign-in (your own keys)

Neon's shared Google keys are for development only. For production:

1. Google Cloud Console > APIs & Services > OAuth consent screen: set the app name (JIIT Toppers), support email and the site address.
2. Credentials > Create credentials > OAuth client ID > **Web application**.
   - Authorised JavaScript origins: the live site (for example `https://your-domain`) and `http://localhost:3000` for development.
   - Authorised redirect URI: `<NEON_AUTH_BASE_URL>/callback/google` (exactly, no trailing slash).
3. Neon console > your project > Auth > OAuth providers > Google: switch from shared to your own client ID and secret. The secret stays in Neon only.
4. Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` to the same client ID in the deployment and redeploy.

## Before going live

- **Trusted domains:** Neon console > Auth > Domains: add the site's exact address (`https://your-domain`, no trailing slash). Without it Google sign-in fails with `invalid domain`. `localhost` is allowed already.
- **Email sender:** replace Neon's shared sender with your own SMTP (Neon console > Auth > Email) for reliable delivery.
- Check `/status` on the deployed site: database and sign-in should both say "Working".

## Developing on a Jio connection

If `nslookup <your neon host>` answers "Query refused", your router's DNS is blocking `neon.tech`, so the database and sign-in can't be reached from `next dev`. Use another network, or set your computer or router to a public DNS such as `1.1.1.1` or `8.8.8.8`. A deployed site is unaffected for the database, because only the server talks to it.

## Database changes

- Prisma migrations live in `prisma/migrations`; keep the history intact.
- Review the live schema before applying anything, and take a branch or snapshot in Neon before a destructive change.

## References

- Neon Auth: https://neon.com/docs/auth/overview
- OAuth setup: https://neon.com/docs/auth/guides/setup-oauth
- Trusted domains: https://neon.com/docs/auth/guides/configure-domains
- Production checklist: https://neon.com/docs/auth/production-checklist
- Google Identity Services: https://developers.google.com/identity/gsi/web
