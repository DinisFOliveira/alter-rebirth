# Alter Rebirth

A personal app for the iPhone, and for Android, that turns good days into a stronger version of you: habits, training, food, sleep and money, with an alter that levels up as you keep going.

Built with [Expo](https://expo.dev) (SDK 58) and React Native. Your data stays on the phone. If you join a group of friends, they see your best sets and workouts through a [small server](server/README.md), and nothing else.

## Run it

```bash
npm install
npx expo start --tunnel
```

Scan the QR code with Expo Go on the phone. `npx expo start --web` opens it in the browser.

## Before a push

```bash
npx tsc --noEmit
npx expo lint
npm test
```

Every push to `main` builds the app and uploads it to TestFlight (`.github/workflows/testflight.yml`). Work in progress lives on the other branches.

## Android

A push to the branch `android-check` walks through the app in an emulator with made-up data (`.github/workflows/android.yml`). With "Launch" in its message it also makes the APK and leaves it in the branch `android-apk` ([the newest one](https://github.com/DinisFOliveira/alter-rebirth/raw/android-apk/alter-rebirth.apk)), and whoever has the app is told. It has the same data and the same groups of friends. Steps, sleep and workouts come from Health Connect. The widgets, the Apple Watch app and the Shortcuts are only for the iPhone.
