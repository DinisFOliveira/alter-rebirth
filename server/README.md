# The leaderboard's server

A small program that lets friends compare their training in Alter Rebirth. It runs on [Cloudflare](https://www.cloudflare.com), for free. Without it the rest of the app works as always.

You start a group in the app, get a code like `ABCD-EFGH` and send it to your friends. Whoever has the code can join, 12 people at most.

## What it keeps

- the name you chose
- your best set of each exercise in the last 12 weeks, and how it grew
- this week's workouts: days, sets and kilos, and the sets of the 8 weeks before
- this month's records
- when your app last sent something

There are no accounts, emails or passwords, and it doesn't keep IP addresses. Only the people in your group get to see it. When you leave, or after 90 days without a sign of your app, you are deleted. Cloudflare can restore a database for 7 days, so a last trace is gone a week after that.

The one the app uses is already online. This is for your own copy.

## Put it online

It all works in Safari on the iPhone. You need a GitHub account and a free Cloudflare account.

1. Tap this button and sign in:

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/DinisFOliveira/alter-rebirth/tree/main/server)

2. Let Cloudflare connect to your GitHub. It puts a copy of this folder there, as a project of its own.
3. Leave the names as they are. If it asks about the database, choose to make a new one. Then deploy, and wait a minute or two.
4. In Cloudflare, open **Workers & Pages** and then **alter-rebirth-leaderboard**. Copy its address, which ends in `workers.dev`.
5. Open that address in Safari. `{"error":"unknown"}` is what you want to see: it is awake, and there is nothing to look at without a group.
6. On GitHub, open `src/features/boardApi.js` in the app's own project, tap the pencil and put the address between the quotes of `SERVER`:

   ```js
   const SERVER = process.env.EXPO_PUBLIC_BOARD_URL || 'https://alter-rebirth-leaderboard.YOUR-NAME.workers.dev';
   ```

   Save it on `main`. That makes a new version of the app, and the leaderboard is in it.

Your account's name is part of the address, and Cloudflare may have made it from your email. Change it before step 6 if you don't want it in the code: **Workers & Pages**, **Account details**, the pencil beside **Subdomain**.

### From a computer

When the button doesn't work ("Connection blocked"), do it from a computer with [Node.js](https://nodejs.org). Copy this folder, delete `database_id` from `wrangler.jsonc`, and in the copy run:

```sh
npx wrangler login
npx wrangler deploy
```

It makes the database by itself and prints the address. To change it later, do the second line again from the same copy.

## Good to know

- **It costs nothing.** The free plan has 100,000 requests a day, and 5 million rows read and 100,000 written in the database. A group of friends uses a tiny part of that. Past it, the leaderboard just stops until midnight UTC.
- **The address isn't a secret.** Without a group's code it shows nothing.
- **Changing it later.** The copy from step 2 doesn't follow this folder. Put the new `worker.js` in the copy as well, and Cloudflare updates by itself.
- **Switching it off.** Delete `alter-rebirth-leaderboard` in Cloudflare twice: under Workers & Pages, and the database under D1.
