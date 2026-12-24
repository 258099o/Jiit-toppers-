# JIIT Toppers for Android

A small signed APK that opens the live site full screen (a Trusted Web
Activity). It always runs the latest site, works offline through the site's
service worker, and shows the site's reminders as app notifications.

## Build

Needs JDK 17, the Android SDK (platform 35, build-tools 35) and Gradle 8.10.

1. Build the unsigned APK for the live site's host:

   ```
   gradle assembleRelease -PtwaHost=your.site.host
   ```

2. Sign it and publish it on the site (you type the key's passwords; the first
   run creates the key `jiit-toppers.keystore`):

   ```
   powershell -ExecutionPolicy Bypass -File .\sign-apk.ps1
   ```

   **Back up `jiit-toppers.keystore` and its password and never commit them.**
   Every update must be signed with the same key, or phones refuse to update.

3. The signed APK lands in `public/downloads/jiit-toppers.apk`. The site then
   shows a "Download Android app" button on the dashboard and in Settings that
   downloads it straight from the site.

4. Set these on the site, using the SHA-256 the script prints:
   - `ANDROID_APP_PACKAGE=in.jiittoppers.app`
   - `ANDROID_APP_SHA256=<the SHA-256 fingerprint>`

   `/.well-known/assetlinks.json` then proves the app and the site belong
   together and Android hides the browser bar.

To release an update, raise `versionCode` and `versionName` in
`app/build.gradle`, build, sign and replace the APK.
