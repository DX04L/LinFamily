# LF Android Shell v0.1 — Pilot

Status: source implementation; Android build and real-device tests are not yet verified.

A thin Trusted Web Activity using Google's Android Browser Helper (the same underlying TWA approach used by Bubblewrap). No local copy of LF, no new authentication, database, WebView or native bridge. Browser/PWA/Android use the production LF URL. Existing web files and Cloudflare deployment are unchanged.

## Build
- JDK 17, Android SDK platform 35 + build-tools 35.0.0, Gradle 8.9.
- From repository root: `gradle -p android :app:assembleDebug :app:lintDebug`.
- Debug output: `android/app/build/outputs/apk/debug/app-debug.apk`, package `com.linfamily.app.pilot`. Default debug certificates may differ between CI machines. Reinstalling a pilot with a different signer requires uninstalling the pilot.
- Release candidate: `gradle -p android :app:assembleRelease`, unsigned until signed by the owner. Package `com.linfamily.app`.
- Use Android Studio or Android SDK apksigner to sign with a stable owner-controlled release keystore. Keep the private key and passwords outside Git; do not send them in chat. Verify APK with `apksigner verify --verbose --print-certs <apk>`.
- Run `python3 android/scripts/assetlinks.py <actual-release-SHA256> --out /tmp/assetlinks.json`. Review/merge the generated statement at the website root `.well-known/assetlinks.json` only after the real signing certificate is verified. No debug certificate, placeholder or verification bypass is deployed.
- Serve DAL JSON over HTTPS with HTTP 200, application/json, no redirect. Until verified, expect browser Custom Tabs (URL bar); this is intentional. Only LF is trusted in v0.1. Other origins use normal browser security UI unless separately reviewed and verified.
- Launcher only: do not claim all LF links as Android App Links in this pilot. The browser retains ownership of web navigation, login, storage, cookies and permissions.

## Acceptance (all device checks pending)
Install/start; Google popup and return; close/reopen; sleep/resume; LF/DX/YA/SR navigation and correct privilege separation; Second Brain session and return; Android back/external links; file uploads/downloads, camera/mic; Pinky; offline + reconnect; site updates without reinstall; push notifications (browser behavior, no native delegation in v0.1); same-key release upgrade; unchanged Browser/PWA. Test Chrome and Brave separately, including browser-provider differences. TWA may not share the previous PWA session if a different provider is used. Never bypass authentication or origin verification to pass tests.

## Rollback
Pilot changes are isolated in android/ and its build workflow. Do not merge a DAL statement until certificate validation. No existing website files are modified. Remove the separate pilot app to rollback on device. Preserve release key and increment versionCode for future shell releases.
