# AdMob setup for the existing Sidoo Android app

The web project now includes `@capacitor-community/admob` 9.0.0 and `@capacitor/core` 9.2.0. The plugin includes Google's native Mobile Ads SDK; do not add a second Ads SDK dependency.

## 1. Sync the plugin

Use Capacitor 9 and Android API 26 or later. The Android platform and app ID are already included, so do not run `npx cap init` or `npx cap add android`. Follow `README-ANDROID-SETUP.txt` to configure your SDK location, then run this exact flow after pulling the project in VS Code:

```sh
npm install
npm run build
npx cap sync android
```

For Capacitor 8, use `@capacitor-community/admob@8`; for Capacitor 7, use version 7 instead.

## 2. Add the application ID to Android

Ad unit IDs stay in the database and are read at runtime. Google still requires the AdMob **application** ID in the native manifest before initialization.

In `android/app/src/main/AndroidManifest.xml`, inside `<application>`:

```xml
<meta-data
  android:name="com.google.android.gms.ads.APPLICATION_ID"
  android:value="@string/admob_app_id" />
```

In `android/app/src/main/res/values/strings.xml`:

```xml
<string name="admob_app_id">ca-app-pub-8571371872113405~5972641588</string>
```

This is the application ID (with `~`), not a ad unit ID (with `/`).

## 3. Current ad units

The active settings now use:

- Banner: `ca-app-pub-8571371872113405/5781069891`
- Interstitial: `ca-app-pub-8571371872113405/3304235316`
- Native feed: `ca-app-pub-8571371872113405/7926006604`
- App Open: `ca-app-pub-8571371872113405/2935560497`

Banner and Interstitial placements and intervals are unchanged. Native SDK-owned Medium ads are inserted after every five videos, with stable video-based slot keys. App Open is attempted once during startup; if consent/settings/loading take too long or the user has started interacting, it is skipped rather than shown late. Both new formats respect VIP exclusions and the global/format switches.

There are no Rewarded ad calls, buttons or IDs in Sidoo's Android code. No ad gives the viewer anything in return. The shared AdMob SDK itself supports other formats internally; those unused SDK APIs are not called. Website-only historical verification remains isolated from Android.

## 4. Publish and rebuild

Sync Android, then build a new AAB. Validate the new ads on a physical phone using a registered AdMob test device; do not click live ads during testing. Real delivery depends on consent, approved units and available inventory. The browser preview never requests native AdMob ads.

Empty IDs, disabled formats, VIP membership, denied consent and unavailable inventory produce no ad rather than an app crash. Keep the native ad SDK's attribution, AdChoices and clickable assets intact.
