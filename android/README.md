# JIIT Toppers for Android

The Android app is a Trusted Web Activity: a small signed APK that opens the
live site full screen, so it always runs the latest version, works offline
through the site's service worker and gets the same reminders.

## Build the APK

Needs JDK 17 and the Android SDK (Bubblewrap can download the SDK for you).

1. In `twa-manifest.json`, replace `REPLACE_WITH_PRODUCTION_HOST` with the
   site's production host (for example `jiit-toppers.vercel.app`).
2. From this folder run `npx @bubblewrap/cli build`. The first run creates the
   signing key `jiit-toppers.keystore` and asks for its passwords.
   **Keep the keystore and passwords safe and never commit them**: every update
   must be signed with the same key.
3. Copy the signed `app-release-signed.apk` to `public/downloads/jiit-toppers.apk`.
   The site then shows a "Download Android app" button (dashboard and Settings)
   that downloads it directly from the site.
4. Print the key's fingerprint with
   `keytool -list -v -keystore jiit-toppers.keystore -alias jiit-toppers`
   and set these environment variables on the site:
   - `ANDROID_APP_PACKAGE=in.jiittoppers.app`
   - `ANDROID_APP_SHA256=<the SHA-256 fingerprint>`

   `/.well-known/assetlinks.json` then proves the app and site belong together,
   and Android hides the browser bar.

To release an update, raise `appVersionCode` and `appVersionName`, rebuild and
replace the APK.
