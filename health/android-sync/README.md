# Vital-X Sync | Android pilot

Purpose: read Health Connect StepsRecord and ActiveCaloriesBurnedRecord aggregates for the last seven Taipei calendar days. Android 9+; Android 13 and below need the separate Google Health Connect application. The partner app (e.g. Mi Fitness) must actually write these data types. On Android, explicit read grants for both types are requested; no write, network, background or other health permissions are requested.

## First-release transport

The existing Vital-X is a web application; the browser has no native Health Connect SDK access. This pilot uses an explicit file handoff, not unattended/background sync: the Android app saves `vitalx-activity.json` via the system document picker, then the user selects it under Overview → Wearable devices → Health Connect sync and confirms import to the signed-in account. No credentials, URLs containing health data, new server, Firebase rule change or AI call is involved. Delete the export from the phone after importing if desired. For a future automatic transport, keep the native reader and versioned daily snapshot contract, and design a revocable, least-privilege account pairing separately; do not put tokens or sensitive payloads in URLs.

## Build / test

JDK 17, Android SDK platform 36, Gradle 8.11.1. From this directory: `gradle :app:assembleDebug :app:lintDebug`. CI workflow `vitalx-android-sync.yml` builds a debug APK for pilot testing. It is not a Play Store release, and a stable signing key will be needed for updates. Verify APK builds before installation; grant only the two read permissions; compare today and yesterday with Health Connect/Mi Fitness. Confirm file preview, duplicate re-import, missing metrics and another account's isolation. A missing value is not zero; active kcal excludes basal metabolism. No medical or dietary decisions are made using the numbers.

## Review / rollout

Only the existing overview activity card, schema completion and authenticated import dialog change. Preserve all original tabs, dashboard, meal calculations, exercise plan, measurement and report data, account isolation, and revision-based cloud transactions. Snapshot import replaces only its daily activity field if newer. Web regression: `node --test tests/health-*.test.mjs tests/ai-endpoints.test.mjs`. Android build, device permission, actual Mi Fitness data and signed-in production import remain separate acceptance gates. Roll back only the feature commit; write format is additive and old web versions keep the stored daily field.
