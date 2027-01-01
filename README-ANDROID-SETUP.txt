SIDOO ANDROID SETUP (CAPACITOR 9)
================================

The project already includes capacitor.config.ts and the android folder.
App ID: com.sidoo.app
App name: Sidoo
Web assets: dist

Do not run npx cap init or npx cap add android again.

ANDROID SDK LOCATION
--------------------
Choose ONE of these options on your computer:

Option 1: Windows local.properties
1. Open the android folder.
2. Copy local.properties.example to a new file named local.properties.
3. Open local.properties and replace USERNAME with your Windows username.
   Example: sdk.dir=C:\\Users\\Ali\\AppData\\Local\\Android\\Sdk
4. If Android Studio installed the SDK somewhere else, use that path instead.

Option 2: ANDROID_HOME environment variable
Set ANDROID_HOME to your Android SDK path.
Typical Windows path: C:\\Users\\USERNAME\\AppData\\Local\\Android\\Sdk
Replace USERNAME with your Windows username, then close and reopen VS Code
or the terminal before running the commands below.

Do not commit android/local.properties. It is specific to your computer.
The included android/local.properties.example must remain in the project.

FRESH DOWNLOAD BUILD
--------------------
Open a terminal in the project root and run:

npm install
npm run build
npx cap sync android

npm run build creates dist with index.html inside it. The Android folder is
already configured, and npx cap sync android copies those public web assets
into the existing native project. Open Android Studio only after these steps.

APP AND WEBSITE
---------------
npm run build on your computer always builds the Android app version:
Post Video, Like, Comment, Follow, Profile and Chat only. Every other
feature is left out of it and exists only on the website (sidoo.app),
which Lovable builds when you publish.
Delete My Account in the app calls the published website, so publish the
website before you test account deletion on a phone.

GOOGLE SIGN-IN IN THE APP
-------------------------
Google sign-in opens in the phone's browser and returns to the app through
com.sidoo.app://auth/callback. Run npx cap sync android after npm install so
the Browser and App plugins are added to the Android project.
In Lovable, under Users > Settings, Google needs your own Google client ID
and secret, and Advanced > Redirect URLs needs com.sidoo.app://auth/callback.

PUSH NOTIFICATIONS (ONESIGNAL)
------------------------------
The official onesignal-cordova-plugin is part of the project. npx cap sync
android adds it to the Android project; no extra Android code is needed.
OneSignal starts when the app opens (Android only). The app asks for
notification permission only after sign-in, after its own short explanation.
In the OneSignal dashboard, the Android (Firebase) setup for app
fdf3780f-8ce8-4612-a201-a4baffbc6a58 must be completed for package
com.sidoo.app, or phones cannot receive anything.

VOICE MESSAGES
--------------
The local SidooVoice plugin is included in android/app and registered in
MainActivity. It records mono AAC/m4a at 32 kbps. No additional npm plugin is
needed. RECORD_AUDIO is included; permission is requested only on mic use.
Publish the website, then run npm run build and npx cap sync android and
install the new Android Studio build. Existing installed apps cannot use
this new native recorder until replaced with that build.
