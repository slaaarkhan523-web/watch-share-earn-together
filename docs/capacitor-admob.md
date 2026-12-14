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
<string name="admob_app_id">ca-app-pub-3014458269311614~3022530297</string>
```

This is the application ID (with `~`), not a banner/interstitial/rewarded unit ID (with `/`).

## 3. Enable signed rewarded-ad verification

In the AdMob console, open the rewarded ad unit's **Server-side verification** settings and set this callback URL:

```text
https://sidoo.app/api/public/admob-reward
```

The app supplies the signed-in user ID and `sidoo_coins_v1` as custom data. The callback verifies Google's signature and ad unit before calling the atomic 50-coin credit function. Client completion events never credit coins directly. Test ads do not send SSV callbacks.

## 4. Publish and rebuild

Publish the web app, sync Android again, then build a new AAB. Test banner, interstitial, and rewarded delivery on a physical phone using your registered AdMob test device until the app and units are approved for live traffic.

Empty ad unit IDs, disabled formats, VIP membership, denied consent, unavailable inventory, and website access all produce no native ad and no reward rather than an app crash.
