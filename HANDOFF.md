# Alter Rebirth: handoff for a new session

Paste this file into a new conversation, or point Claude at it, to continue where we left off.

## Goal
An original iPhone self-improvement app called **Alter Rebirth**. It is inspired by the *features* of "Life Reset: 66 Day Habit", but it is not a copy: it uses its own name, design and wording, because Apple rejects copycat apps (rule 4.1/4.3). The aim is TestFlight first, then the App Store.

## Setup and environment (important)
- **PC:** Windows 10, no Mac. The plan is to build iOS in the cloud with **Expo EAS**.
- **Project folder:** `alter-rebirth/` (Expo SDK 58, React Native 0.88, Expo Router, React Compiler on).
- **Node:** `C:\Program Files\nodejs`. PowerShell blocks `npm.ps1`, so call `npm.cmd` / `npx.cmd` by full path.
- **Certificate issue:** npm fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. Fix it with `$env:NODE_OPTIONS='--use-system-ca'` before npx commands.
- **Network:** the PC (ethernet) and the iPhone are on different networks, so you must use `npx expo start --tunnel`. The tunnel address **changes on every restart**, so the phone needs a new QR code each time.
  - Generate one with: `npx qrcode -o qr.png -w 600 "<exps:// tunnel URL>"`.
  - Tip: sign in to Expo Go with the same account, and the server shows under Development servers without a QR code.
- **Expo account:** username `krackeyy`, project owner `kkiy`. The CLI is logged in.
  - EAS project ID: `3ab215ed-730c-4123-b67c-b19f896ae106` (already linked in `app.json`).
  - Login only worked through the browser flow (`npx expo login`), since the account has no password.
- **Apple Developer account:** **not yet**. This is needed for TestFlight, the App Store, widgets and a standalone build.
- **Testing:** the user runs the app in **Expo Go** on an iPhone.
- **Checks:** `npx tsc --noEmit`, `npx expo lint` and `npx expo-doctor` all pass (20/20). See `AGENTS.md` in the project for Expo rules.

## App config (`alter-rebirth/app.json`)
- Name "Alter Rebirth", bundle ID `com.kkiy.alterrebirth`, iPhone only, portrait, dark mode.
- `ITSAppUsesNonExemptEncryption: false`.
- Icon `assets/images/icon.png`: 1024×1024 with no transparency (purple/teal gradient with chevrons).
- `eas.json` has development, preview and production profiles (production has autoIncrement).

## Code layout (`alter-rebirth/src`)
- `app/_layout.tsx`: SafeAreaProvider, StoreProvider and Slot.
- `app/index.tsx`: custom 5-tab bar (Alter, Today, Quit, Journal, Progress). It shows Onboarding until `state.onboarded`, and the EvolutionModal when the stage is above `seenStage`.
- `features/store.js`: state in AsyncStorage under key `alter-rebirth-state-v2`. Also XP and level, streaks, a migration step, and actions: toggleHabit, addHabit(name, emoji, stat), deleteHabit, quits, journal, setAlterName, markStageSeen, completeOnboarding, restartProgram(hardMode), resetAll.
- `features/dates.js`: dayKey, addDays, parseDay, daysBetween.
- `features/program.js`: the 66-Day Rebirth.
  - Phases: Break 1–22, Build 23–44, Become 45–66.
  - Milestones at 7/22/44/66 completed days: +50/100/150/300 XP.
  - Hard Mode: −30 XP per missed day; 3 misses (lives) fail the run.
  - A day counts only if all core habits are done.
  - `programStatus()` computes everything.
- `features/alter.js`:
  - 5 evolution stages by level: Dormant 1, Awakened 3, Ascending 5, Ascended 8, Reborn 12.
  - 4 stats: Body, Mind, Spirit, Discipline. Habits feed a stat, journal entries add Spirit, and quit-days add Discipline.
- `features/AlterAvatar.js`: an SVG figure (react-native-svg) with a breathing animation. Eyes, sparks, rings, wings and a halo appear by stage.
- `features/EvolutionModal.js`: the "REBIRTH, X evolved!" popup.
- `features/ProgramCard.js`: the Day X/66 ring, phase, today's status, lives, milestones and restart.
- `features/components.js`: Card, ProgressBar, Title, Button, and PromptModal (emoji and choice chips).
- `features/screens/`: Alter, Today (day banner and CORE tags), Quit (live timers and milestone badges), Journal (mood and prompt, +15 XP), Stats/Progress, and Onboarding.
  - Onboarding has 5 steps: welcome → 9 focus areas → core habits → name and Hard Mode → start.

## Done and tested
- Habits, streaks, XP, levels, quit timers, journal and progress charts.
- Alter ego avatar, evolution, attributes and the evolution popup.
- Onboarding survey and the 66-Day Rebirth with Hard Mode. Tested in the browser, plus 9 logic tests that passed.
- **Rebuilt on 2026-12-04** from the exported chat history after the original folder was deleted. Type check, lint, expo-doctor (20/20), the 9 logic tests and a browser walkthrough all pass. Not yet confirmed on the iPhone.

## Next steps (suggested order)
1. Confirm the new version runs on the iPhone (Expo Go).
2. Daily reminders (local notifications; `expo-notifications` works in Expo Go for local notifications).
3. Edit habits (rename, emoji, weekdays, reorder).
4. "Trials": weekly challenges for bonus XP.
5. Polish: animations, confetti on level-up, sounds, VoiceOver labels.
6. Store listing: privacy policy URL ("Data Not Collected"), description, keywords, screenshots.
7. After the Apple Developer account: `npx eas-cli@latest build -p ios --profile production`, then `eas submit -p ios`, then TestFlight. Add a home screen widget at this point.

## Notes
- Keep the "66 days" wording soft ("research suggests…"), with no medical claims.
- Check that the name "Alter Rebirth" isn't taken on the App Store.
- Ideas for later: a seasonal leaderboard (needs a backend) and widgets (need a paid account or a Mac).
