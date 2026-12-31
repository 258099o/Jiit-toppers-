# Store listing for JIIT Toppers Connect

Not submitted anywhere yet; the owner publishes. Packages: `chrome.zip`, `edge.zip`, `firefox.zip`, built by `node scripts/build-connect.mjs`.

**Name**: JIIT Toppers Connect

**Summary**: Opens My JIIT with your attendance, results and datesheet after you sign in on the JIIT portal. Unofficial student project.

**Category**: Education (or the nearest the store has)

**Language**: English

**Description**

> See your JIIT attendance, results and datesheet in My JIIT on JIIT Toppers, without typing anything in.
>
> 1. Open My JIIT and press Connect with JIIT.
> 2. Sign in on JIIT's own student portal, as you always do.
> 3. You come back to My JIIT, connected.
>
> Tick "Stay connected" and My JIIT also reconnects each time you sign in to the portal. Press Disconnect to stop.
>
> The add-on never sees your Google account or any password. It acts only after you ask, contacts no server itself and changes nothing on the portal.
>
> JIIT Toppers is an independent student project. It is not made, approved or endorsed by JIIT.

**Website**: https://jiit-toppers.vercel.app/portal

**Privacy policy**: https://jiit-toppers.vercel.app/privacy

## Pictures

All show an example student with made-up numbers.

- `screenshots/1-connect.png` (1280 × 800): "Press Connect, then sign in on JIIT's own portal"
- `screenshots/2-connected.png` (1280 × 800): "Your attendance, with what you can miss"
- `screenshots/promo-440x280.png`: small promotional tile
- Store icon: `extension/icons/128.png`

## Answers for the forms

- **Single purpose**: bring the student's own JIIT portal session to JIIT Toppers in the same browser after they sign in.
- **`storage`**: remembers whether the student chose to stay connected, and holds a session in memory between the two tabs.
- **Access to `webportal.jiit.ac.in`**: reads the session the portal keeps in the tab.
- **Access to `jiit-toppers.vercel.app`**: hands the session to the My JIIT page.
- **Remote code**: none.
- **Data use**: authentication information, and the name and enrollment number the portal keeps with it. Passed only to the My JIIT page, which uses them to fetch the student's own data through the JIIT Toppers server; that server does not keep the session. Not sold, not used for anything else.

## Notes for the reviewer

Signing in needs a JIIT student account, which cannot be shared. The add-on can still be checked without one: on My JIIT, the Connect button replaces the set-up steps once the add-on is installed, and pressing it opens the JIIT portal. The source is plain JavaScript, not minified or bundled.
