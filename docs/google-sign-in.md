# Google sign-in with our own Google client

Until this is done, sign-in uses Neon's shared Google client. Google's page then says "to continue to Neon Auth", Neon asks that it is not used for real visitors, and networks that block `*.neon.tech` (some Jio connections) cannot finish it.

The site switches over by itself. `lib/server/google-sign-in.ts` checks which client Neon Auth uses, and once it is the Google Classroom client already saved in Vercel, "Continue with Google" goes straight from this site to Google and back. No code or Vercel setting changes.

## Steps (project owner)

1. **Publish the Google app first.** In Google Cloud Console, open Google Auth Platform for the project that holds the Classroom client. Under **Branding**, set the app name (JIIT Toppers), support email and logo. Under **Audience**, the status must be **In production**. In **Testing**, only the test users listed there can sign in, so students would be locked out of Google sign-in.
2. **Check the client.** Under **Clients**, open the web client Classroom uses. Its redirect addresses must include `https://jiit-toppers.vercel.app/api/classroom/callback` (it already does if Classroom works). Also add `<NEON_AUTH_BASE_URL>/callback/google`, which older open pages may still use.
3. **Give Neon the same client.** On your own computer, signed in to the Neon CLI, with the client ID and secret from step 2:

   ```
   neon neon-auth oauth-provider update --provider-id google --oauth-client-id <client-id> --oauth-client-secret <client-secret>
   ```

   This replaces the shared client in place. The Neon Console can only remove Google and add it again, and Google sign-in stops working in between.
4. **Wait up to ten minutes, then try it** in a private window. Google's page should name JIIT Toppers.

Do not put the secret in the repository or in a chat.

## If it goes wrong

- `neon neon-auth oauth-provider list` should show `google` as `standard`, not `shared`.
- The server log line `google_sign_in_failed` says which step failed, without naming the student.
- `GOOGLE_SIGNIN_DIRECT=false` in Vercel, then a new deployment, goes back to Neon's own redirect.
- The email code always works and opens the same account.
