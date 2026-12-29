# JIIT Toppers Connect (browser add-on)

The way My JIIT connects on a computer. The student presses **Connect with JIIT**, signs in on JIIT's own portal with Google, and is brought back with their data loading. With "Stay connected" ticked, every later sign-in to the portal reconnects My JIIT by itself.

## How it works

| File | Runs on | Does |
|---|---|---|
| `extension/site.js` | JIIT Toppers | Passes `hello`, `connect` and `forget` from the page to the add-on, and the session back |
| `extension/portal.js` | `webportal.jiit.ac.in:6011` | Reads the portal's own session after sign-in, only when it was asked for |
| `extension/background.js` | the browser | Carries the session between the two tabs, in memory only |

The page side is `lib/client/connect-addon.ts` and `components/portal/portal-bridge.tsx`. Every session passes the checks in `parseHandoff` (`lib/portal/handoff.mjs`).

It asks for one permission, `storage`, contacts no server, never sees Google or a password, and changes nothing on the portal. If a different student signs in to JIIT on the same computer, My JIIT is left as it was.

Why not sign in inside the site or the Android app: Google hands JIIT's sign-in to JIIT's address only, and refuses embedded browsers. Getting past that means posing as another browser, which this project does not do.

## Which way a device is offered

`lib/portal/connect-way.mjs` picks one; the rest sit behind "Other ways to connect".

| Device | Offered |
|---|---|
| Chrome, Edge, Brave or Firefox on a computer | The add-on |
| Firefox for Android | The add-on once it is in Firefox's store (it installs from nowhere else), import until then |
| Other Android browsers | Import |
| iPhone, iPad, Safari | Import |

Phones are also told that connecting once on a computer, signed in to JIIT Toppers, makes the data show on the phone.

## Import

The student pastes the text of a portal page, chooses the portal's PDF, or shares either to the installed Android app.

- `lib/portal/import-text.mjs` reads the table by its column headings. A row is used only when every cell fits its column; rows left out are counted and shown. No headings, or mostly unreadable rows, is a refusal with the next step.
- `lib/portal/import-pdf.mjs` places a PDF's text under its headings. pdf.js loads only when a PDF is chosen. `app/api/portal/marks-pdf` only passes JIIT's file through, so there was no PDF reading to reuse.
- The student checks and corrects every row before it is saved, with `source: 'import'`. It is always shown as "Imported by you on <date>".
- Sharing (`share_target` in `app/manifest.ts`) is answered on the phone by `public/sw.js`, which checks type and size (PDF up to 5 MB, text up to 200,000 characters). If the service worker is not running yet, the post does reach `/portal/share` on the server, which reads and stores nothing and asks the student to share again.

**A real sample is still needed.** Nobody has given the project the real copied text or PDF of the portal. The headings come from the field names in `lib/portal/protocol.mjs`, and every test page is made up. Before relying on import, compare it with one real page each of attendance, marks, datesheet and SGPA/CGPA, with the student's name and enrollment number replaced.

## Changing it

1. Edit the files in `extension/`. For a store update, raise `version` in `manifest.json`.
2. Run `node scripts/build-connect.mjs`. It repacks `public/downloads/jiit-toppers-connect.zip` and the store packages in `docs/connect-store/`; a unit test fails if you forget.
3. Run `npm test`, and `npx playwright test connect` after a build. The browser test needs Playwright's Chromium (`npx playwright install chromium`), because Chrome and Edge no longer load add-ons from the command line.

## Publishing (owner)

Until it is in a store, students install it by hand with developer mode, which suits testing more than a whole campus. Upload the package made for each store; the listing text and pictures are in [`connect-store/listing.md`](connect-store/listing.md):

- **Microsoft Edge Add-ons** (`edge.zip`): no registration fee when this was written. Chrome and Brave users can install only from the Chrome Web Store.
- **Chrome Web Store** (`chrome.zip`): one-time developer registration fee.
- **Firefox Add-ons** (`firefox.zip`): no fee when this was written, and it also covers Firefox for Android.

Check each store's current terms before you submit. Then set the listing's address in Vercel and redeploy; My JIIT shows a "Get the Connect add-on" button in place of the manual steps:

- `NEXT_PUBLIC_CONNECT_CHROME_URL` (also used for Brave, and for Edge until it has its own)
- `NEXT_PUBLIC_CONNECT_EDGE_URL`
- `NEXT_PUBLIC_CONNECT_FIREFOX_URL` (also turns the add-on on for Firefox for Android)

The older `NEXT_PUBLIC_CONNECT_ADDON_URL` still works and is matched to its store by its address.
