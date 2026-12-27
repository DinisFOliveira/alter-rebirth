# Alter Rebirth: handoff for a new session

A personal, original app for the iPhone, and for Android: habits, training, calories, money, sleep and mood, with an alter ego that grows with you. It is on TestFlight.

## Working on it
- Expo SDK 58, React Native, Expo Router, React Compiler. Read `AGENTS.md` first.
- Run it on a phone in Expo Go: `npx expo start --tunnel`. The address changes on every start. On Windows, npm may need `NODE_OPTIONS=--use-system-ca`.
- Expo Go and the browser show made-up data (`src/features/demo.js`). A new feature that needs data adds it there and raises `DEMO_VERSION`.
- Before committing: `npm test`, `npx tsc --noEmit` and `npm run lint`. GitHub runs the three on every push to a branch other than `main`. `node tests/run.cjs food` runs only the tests with "food" in the name.

## Branches
- `next`: the app. New work starts here.
- `widgets`: `next` plus widgets and Apple Health.
- `watch`: `widgets` plus the Apple Watch app. It holds everything.
- `main`: what is on TestFlight. Every push to it builds and uploads, unless the message says `[skip ci]`.
- `android-check`: a copy of `watch`. A push to it tries the app in an emulator, and with "Launch" in its message makes the APK too (see the README).

Merge in that order, always with a merge commit. Swift can be compiled without a build: see `.github/workflows/native-check.yml` on `watch`.

## Code
- `src/app`: the screens' routes. One tab bar (Today, Train, Alter, Money, Progress), and one route for every sheet.
- `src/features/store.js`: all state and actions, saved on the phone, with the migrations of older versions.
- `src/features/*.js` without a capital: rules, with no interface. With a capital: components.
- `tests/`: they load the rules in node, with a clock that stands still (`harness.cjs`) and made-up people (`people.cjs`). A test for files only some branches have skips itself on the others.
- `src/features/habitTips.js` and `looksTips.js`: the Tips pages. House rules at the top; `tests/habit-tips.test.cjs` checks length and that every habit has a page.
- What only one phone has goes through `phone.js`; a file ending in `.android.js` takes the place of its namesake there.
- XP rules never judge the past again: a change is a new entry in `RULE_SETS` (`progression.js`) that counts from a day on.
- A sheet's buttons go in its content, not in its top edge: there iOS takes the tap for a drag.

## Choices to keep
- Interface in English, few words, no copied programs, names or art.
- Money gives no XP. Bank and broker access only reads.
- Personal data never goes in the code: this repository is public.
