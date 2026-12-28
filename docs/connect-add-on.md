# JIIT Toppers Connect (browser add-on)

Connects My JIIT without the bookmark. The student presses **Connect with JIIT**, signs in on JIIT's own portal with Google, and is brought back with their data loading. With "Stay connected" ticked, every later sign-in to the portal reconnects My JIIT by itself.

## How it works

| File | Runs on | Does |
|---|---|---|
| `extension/site.js` | JIIT Toppers | Passes `hello`, `connect` and `forget` from the page to the add-on, and the session back |
| `extension/portal.js` | `webportal.jiit.ac.in:6011` | Reads the portal's own session after sign-in, only when it was asked for |
| `extension/background.js` | the browser | Carries the session between the two tabs, in memory only |

The page side is `lib/client/connect-addon.ts` and `components/portal/portal-bridge.tsx`. The session has the same form as the bookmark's and passes the same checks (`parseHandoff`).

It asks for one permission, `storage`, contacts no server, never sees Google or a password, and changes nothing on the portal. If a different student signs in to JIIT on the same computer, My JIIT is left as it was.

Why not sign in inside the site or the Android app: Google hands JIIT's sign-in to JIIT's address only, and refuses embedded browsers. Getting past that means posing as another browser, which this project does not do.

## Changing it

1. Edit the files in `extension/`. For a store update, raise `version` in `manifest.json`.
2. Run `node scripts/build-connect.mjs`. It repacks `public/downloads/jiit-toppers-connect.zip`; a unit test fails if you forget.
3. Run `npm test`, and `npx playwright test connect` after a build. The browser test needs Playwright's Chromium (`npx playwright install chromium`), because Chrome and Edge no longer load add-ons from the command line.

## Publishing (owner)

Until it is in a store, students install it by hand with developer mode, which suits testing more than a whole campus. The same zip is accepted by:

- **Microsoft Edge Add-ons**: no registration fee when this was written. Chrome and Brave users can install only from the Chrome Web Store.
- **Chrome Web Store**: one-time developer registration fee.
- **Firefox Add-ons**: no fee when this was written, and it also covers Firefox for Android.

Check each store's current terms before you submit. Then set `NEXT_PUBLIC_CONNECT_ADDON_URL` in Vercel to the listing's address and redeploy: My JIIT shows a "Get the add-on" button instead of the manual steps.

Answers for the store forms:

- **Single purpose**: bring the student's own JIIT portal session to JIIT Toppers in the same browser after they sign in.
- **`storage`**: remembers whether the student chose to stay connected, and holds a session in memory between the two tabs.
- **Access to `webportal.jiit.ac.in`**: reads the session the portal keeps in the tab.
- **Access to `jiit-toppers.vercel.app`**: hands the session to the My JIIT page.
- **Data use**: authentication information, passed only to that page. Not sold, not used for anything else.
- **Privacy policy**: `https://jiit-toppers.vercel.app/privacy`
