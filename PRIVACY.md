# Privacy

Last updated: 29 December 2026

Alter Rebirth has no account, no ads, no tracking and no analytics. What you log stays on your iPhone. The app has nowhere to send it to, except the few things listed below, and each of those only happens when you use that part of the app.

## What stays on your iPhone

Your habits, workouts, food, weight, sleep, mood, notes, money and everything else you type are saved inside the app. If you back up your iPhone (to iCloud or a computer), the app's data is part of that backup, like the data of other apps. That backup is yours: we can't see it.

**Apple Health** is only used if you connect it, and you choose what it may read and save.

- It can read weight, body fat, sleep, steps, water, workouts (with calories and heart rate), mindful minutes and daylight.
- It can save the food, water, weigh-ins, workouts and mood you log here.
- What it reads is used inside the app only. The app sends it to nobody and never uses it for advertising. The weigh-ins, body fat, nights and workouts it brings in become part of your data, so they are also in your iPhone's backup and in any backup file you make.

**The camera** only reads barcodes on food. No pictures are kept or sent.

**Payments and transfers that log themselves** only do so if you set it up in Apple's Shortcuts app. Shortcuts then hands the app the amount, the place and the name of the card of an Apple Pay payment, the title and words of a notification from MB WAY, or the words on the screen when you tap the back of the iPhone twice. The app reads them on the iPhone, keeps the amount, the name and the day in your money page, and forgets the rest. No picture of the screen gets to the app. A notification with an amount it can't place waits for you to say what it was. Phone numbers are cut to their last three digits.

**Reminders** are made on the iPhone itself, not sent from a server.

## What leaves your iPhone, and when

| When you | What is sent | To |
| --- | --- | --- |
| search for a food online | the words you typed | Open Food Facts and nutrition.denizlg24.com (two food databases) |
| scan a barcode the app doesn't know | the number of the barcode | nutrition.denizlg24.com, then Open Food Facts if it isn't there |
| add a crypto wallet | its public address | a public service of its own network: publicnode.com, mempool.space, litecoinspace.org, xrplcluster.com or trongrid.io |
| have crypto in the app | which coins, to get their price | Kraken's public prices |
| connect Trading 212 or Kraken | the key you made there, to read your balance. Kraken's private key itself is never sent, only a signature made with it | Trading 212 or Kraken, directly |
| join a leaderboard group | see below | the leaderboard's server |

Like any website you visit, these services can see your internet address. They have their own privacy policies.

Trading 212 and Kraken are read only. Their keys are kept in the iPhone's Keychain, not with the rest of your data and never in a backup file.

Some buttons open another app or website, such as a help page, Shortcuts, or a phone call. Backup files, pictures of your week or month, and the text for an AI only go where you send or paste them. A backup file has everything in it, also health and money, so keep it somewhere safe.

## The leaderboard

It is optional. If you start or join a group, the app sends:

- the name you typed for the group
- your best set of the last 12 weeks in up to 40 exercises (weight and repetitions), and how it grew
- this week's workouts: days, sets (also day by day) and total weight, and the sets of each of the 8 weeks before
- this month's records: how many (also day by day), and the latest six with the set they beat

It is updated while you are in the group, along with the time of the last update. With reminders on, the iPhone also asks for the scores now and then while the app is closed, to tell you when a friend passes you; turn that off in Settings › Reminders and night mode. Up to 12 people who have the group's code can see it. Nothing from Apple Health, and no habits, food, body weight, mood or money, is sent.

When you leave the group, your name and scores are deleted from the server. If the server hasn't heard from you for 90 days, you are deleted that night. Cloudflare, which runs the server, can restore a database for 7 days, so a last trace is gone a week later.

## How to delete everything

- **Progress › Settings › Erase all data** deletes what the app saved, forgets the keys of Trading 212 and Kraken, and takes you out of your group. Do it with internet, or leave the group first, so the server hears about it.
- **Deleting the app** deletes its data too. iOS can keep Keychain items after that, so disconnect Trading 212 and Kraken first, and leave your group.
- What was already saved in Apple Health stays there. You can delete it in the Health app.
- Backups you made (iPhone backups and backup files) are yours to delete.

## On Android

The Android version does the same, with these differences:

- It uses **Health Connect** instead of Apple Health, also only if you connect it.
- The keys of Trading 212 and Kraken are kept with the phone's Keystore.
- If backup is on in your phone's settings, Google keeps a copy of the app's data with the backup of your phone.
- There is no store to bring updates, so the app asks GitHub now and then which version is the newest. Nothing about you is in that question.
- Payments and transfers don't log themselves.

## Beta versions

If you test the app with TestFlight, Apple collects crash logs and usage information and shares them with the developer. That is part of TestFlight, not of this app: see [Apple's page about it](https://www.apple.com/legal/privacy/data/en/test-flight/).

## Questions

Open an issue at https://github.com/DinisFOliveira/alter-rebirth/issues. Issues are public, so please don't put anything private in them.
