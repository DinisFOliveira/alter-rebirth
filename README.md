# Alter Rebirth

A personal iPhone app that turns good days into a stronger version of you: habits, training, food, sleep and money, with an alter that levels up as you keep going.

Built with [Expo](https://expo.dev) (SDK 58) and React Native. Your data stays on the phone. If you join a group of friends, they see your best sets and workouts through a [small server](server/README.md), and nothing else.

## Run it

```bash
npm install
npx expo start --tunnel
```

Scan the QR code with Expo Go on the iPhone. `npx expo start --web` opens it in the browser.

## Before a push

```bash
npx tsc --noEmit
npx expo lint
```

Every push to `main` builds the app and uploads it to TestFlight (`.github/workflows/testflight.yml`). Work in progress lives on the other branches.
