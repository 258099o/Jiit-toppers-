# Google Classroom setup

JIIT Toppers can show each student their own Google Classroom work (read-only):
assignments still to turn in (overdue first), recently turned-in work, and the
latest class announcements. Students can add that work to their study plan or
download the due dates as a calendar file. Nothing is ever submitted or changed
in Classroom.

Without the three settings below, the Classroom page says it isn't switched on
and the dashboard hides the Classroom card. Everything else keeps working.

## 1. Create the Google OAuth client

1. In Google Cloud Console, create (or pick) a project.
2. **APIs & Services → Library**: enable **Google Classroom API**.
3. **APIs & Services → OAuth consent screen**: choose **External**, fill in the
   app name, support email and the site's privacy page (`/privacy`). Add these
   scopes:
   - `https://www.googleapis.com/auth/classroom.courses.readonly`
   - `https://www.googleapis.com/auth/classroom.coursework.me.readonly`
   - `https://www.googleapis.com/auth/classroom.announcements.readonly`

   While the app is in **Testing**, only the test users you list can connect.
   Classroom scopes are sensitive, so serving every student needs Google's
   verification of the app.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**,
   type **Web application**. Authorised redirect URIs, one per site origin:
   - `http://localhost:3100/api/classroom/callback` (local development)
   - `https://<your domain>/api/classroom/callback` (production)

## 2. Set the environment variables

```
GOOGLE_CLASSROOM_CLIENT_ID="<client id>"
GOOGLE_CLASSROOM_CLIENT_SECRET="<client secret>"
CLASSROOM_TOKEN_SECRET="<32+ random characters, e.g. openssl rand -base64 48>"
```

Put them in `.env.local` for development and in the hosting provider's
environment settings for production. Never commit them.

## How the tokens are kept

Google's tokens are encrypted (AES-256-GCM, key derived from
`CLASSROOM_TOKEN_SECRET`) into an httpOnly cookie on the student's own browser,
bound to their JIIT Toppers account id. They are never stored in the database
and never sent to page scripts. **Disconnect** deletes the cookie and revokes
the token at Google. Changing `CLASSROOM_TOKEN_SECRET` disconnects everyone.
