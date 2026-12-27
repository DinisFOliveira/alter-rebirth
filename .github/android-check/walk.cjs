/**
 * node .github/android-check/walk.cjs <apk> <folder for the pictures>: installs the app in the running emulator, looks at
 * it empty and then full of made-up data, and joins a real group of the leaderboard with somebody who isn't there.
 * What it can't do is written down and doesn't stop the rest; it ends with an error when something failed.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const [, , apk, out] = process.argv;
const APP = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo.android.package;
const SERVER = 'https://alter-rebirth-leaderboard.krackeyy.workers.dev';
/** "seed 7" in the message: other taps at random. */
const luck = Number(/seed (\d+)/.exec(process.env.MESSAGE || '')?.[1] || 31);
const only = /only (new|pages|keyboard|board|data|health|remind|update|random|films|share|widget|speed|photos)/.exec(process.env.MESSAGE || '')?.[1];
fs.mkdirSync(out, { recursive: true });
const report = [];
const log = (...said) => {
  console.log(...said);
  report.push(said.join(' '));
};
const PART = 400000; // as in phoneStorage.android.js
const cut = (text, size) => Array.from({ length: Math.ceil(text.length / size) }, (_, i) => text.slice(i * size, (i + 1) * size));
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6, timeout: 90000 });
const shell = (command) => adb('shell', command);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const shot = (name) => fs.writeFileSync(path.join(out, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6, timeout: 60000 }));

/**
 * Everything on the screen: [{ text, label, x, y, top, bottom }]. Android only reads a screen that stands still, so the
 * phone here asks for less motion (disable-animations in android.yml), which the app listens to.
 */
function seen() {
  for (let tries = 0; tries < 4; tries += 1) {
    try {
      shell('rm -f /sdcard/ui.xml');
      const said = shell('uiautomator dump /sdcard/ui.xml 2>&1 || true').trim();
      if (!/dumped to/.test(said)) throw new Error(said);
      const xml = shell('cat /sdcard/ui.xml');
      const plain = (s) => s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&amp;/g, '&');
      return [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
        const get = (name) => plain(new RegExp(` ${name}="([^"]*)"`).exec(node)?.[1] ?? '');
        const [l, t, r, b] = (get('bounds').match(/\d+/g) || [0, 0, 0, 0]).map(Number);
        return { text: get('text'), label: get('content-desc'), kind: get('class'), x: (l + r) / 2, y: (t + b) / 2, top: t, bottom: b };
      });
    } catch (e) {
      if (tries === 3) throw new Error(`the screen could not be read: ${String(e.message).slice(0, 160)}`);
    }
  }
  return [];
}
const fits = (node, what) => [node.text, node.label].some((s) => (what instanceof RegExp ? what.test(s) : s === what));
const find = (what) => seen().filter((n) => n.bottom > n.top && fits(n, what)).pop();

async function tap(what, wait = 1200) {
  const node = find(what);
  if (!node) throw new Error(`not on the screen: ${what}`);
  shell(`input tap ${Math.round(node.x)} ${Math.round(node.y)}`);
  await sleep(wait);
}
/** Scrolls down until it is there. */
async function reach(what, most = 10) {
  let was = null;
  for (let i = 0; i < most; i += 1) {
    const node = find(what);
    // Over the tab bar, or at the end of a page, where it doesn't come any higher.
    if (node && (node.y < 2000 || (node.y < 2320 && node.y === was))) return node;
    was = node?.y;
    shell('input swipe 540 1700 540 900 350');
    await sleep(700);
  }
  throw new Error(`not found by scrolling: ${what}`);
}
const back = async () => {
  shell('input keyevent 4');
  await sleep(1000);
};

/** The app's own page for when something breaks. One that never stands still can't be read, and isn't it. */
const broken = () => {
  try {
    return !!find(/^Your data is still on this phone/);
  } catch {
    return false;
  }
};
async function step(name, run) {
  try {
    await run();
    if (broken()) throw new Error('it ended on the crash screen');
    log('ok  ', name);
  } catch (e) {
    log('FAIL', name, '-', String(e.message).split('\n')[0].slice(0, 200));
    failed += 1;
    try {
      shot(`fail-${name.replace(/\W+/g, '-')}`);
      fs.writeFileSync(path.join(out, `fail-${name.replace(/\W+/g, '-')}.txt`), seen().filter((n) => n.text || n.label).map((n) => `${n.text} | ${n.label}`).join('\n'));
    } catch {
      // the emulator itself is gone: the log says so
    }
  }
}
let failed = 0;

const start = async (wait = 7000, cover = false) => {
  shell(`am start -W -n ${APP}/.MainActivity`);
  await sleep(wait);
  // A slow emulator says so about its own home screen, over the app. About this app it is a failure like any other.
  let stuck;
  try {
    stuck = find(/isn't responding$/);
  } catch {
    // The cover still moves, so it can't be read: up with the finger, as a person does.
    shell('input swipe 540 1900 540 600 250');
    await sleep(2500);
  }
  if (stuck && !/Alter/.test(stuck.text)) await tap('Close app', 1500);
  // The app opens on the alter: a tap takes it away. Under it is Today or the alter's own page.
  if (!cover && find(/^Swipe up$/i)) await tap(/, level \d+$/, 1800);
};
const stop = async () => {
  shell(`am force-stop ${APP}`);
  await sleep(800);
};
const running = () => shell(`pidof ${APP} || true`).trim() !== '';

const KEY = 'alter-rebirth-state-v2';
const DB = `/data/data/${APP}/databases/RKStorage`;
/** Made-up data where the phone keeps it, long ones in parts as phoneStorage.android.js does. */
async function seed(change) {
  await stop();
  const load = require(path.resolve('.github/native-check/load.cjs'));
  const { migrateForTests } = load('store');
  const { demoState } = load('demo');
  const state = { ...demoState(migrateForTests, 'check', new Date(), 7), demo: null };
  change?.(state);
  const text = JSON.stringify(state);
  const parts = text.length > PART ? cut(text, PART) : [];
  const rows = parts.length ? [[KEY, `#parts:${parts.length}`], ...parts.map((part, i) => [`${KEY}#${i}`, part])] : [[KEY, text]];
  const file = path.join(out, '..', 'seed.sql');
  const row = ([key, value]) => `INSERT INTO catalystLocalStorage VALUES ('${key}', '${value.replace(/'/g, "''")}');\n`;
  fs.writeFileSync(file, `DELETE FROM catalystLocalStorage;\n${rows.map(row).join('')}`);
  adb('push', file, '/data/local/tmp/seed.sql');
  shell(`sqlite3 ${DB} < /data/local/tmp/seed.sql && chown $(stat -c %u:%g ${DB}) ${DB}*`);
  return text.length;
}
const value = (key) => shell(`sqlite3 -cmd '.timeout 8000' ${DB} "SELECT value FROM catalystLocalStorage WHERE key='${key}'"`).replace(/\r?\n$/, '');
function savedText() {
  const first = value(KEY);
  const count = Number(/^#parts:(\d+)/.exec(first)?.[1] || 0);
  return count ? Array.from({ length: count }, (_, i) => value(`${KEY}#${i}`)).join('') : first;
}
const saved = () => JSON.parse(savedText());

async function ask(where, method, body, key) {
  const res = await fetch(`${SERVER}/groups${where}`, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(`the server said ${res.status} ${JSON.stringify(data)}`);
  return data;
}

(async () => {
  // An emulator that has just started sometimes refuses the first time.
  for (let tries = 1; ; tries += 1) {
    try {
      adb('wait-for-device');
      adb('root');
      await sleep(3000);
      adb('wait-for-device');
      if (shell('id -u').trim() !== '0') throw new Error('not root yet');
      break;
    } catch (e) {
      if (tries === 8) throw e;
      await sleep(5000);
    }
  }
  // Early in the afternoon: at night the app opens on its sleep screen.
  const hour = new Date().getUTCHours() - 14;
  process.env.TZ = `Etc/GMT${hour < 0 ? hour : `+${hour}`}`;
  // The phone looks for its time zone by itself when it starts, and sometimes puts its own back.
  for (let tries = 0; tries < 6 && shell('date +%H').trim() !== '14'; tries += 1) {
    shell(`settings put global auto_time_zone 0; cmd alarm set-timezone ${process.env.TZ} || setprop persist.sys.timezone ${process.env.TZ}`);
    await sleep(2500);
  }
  adb('install', '-r', '-g', apk);
  adb('logcat', '-c');
  log('time in the phone:', shell('date').trim());

  await step('opens empty', async () => {
    await start(12000);
    if (!running()) throw new Error('it closed by itself');
    shot('new-1');
  });
  if (!only || only === 'new') {
    await step('empty, page by page', async () => {
      await tap(/^Today, tab/);
      shot('new-2-today');
      for (const tab of ['Train', 'Alter', 'Money', 'Progress']) {
        await tap(new RegExp(`^${tab}, tab`), 1800);
        shot(`new-3-${tab.toLowerCase()}`);
      }
    });
  }

  if (only === 'update') {
    await step('it says there is a newer version', async () => {
      await seed();
      await start(9000);
      await tap(/^Today, tab/, 4000);
      shot('update-1');
      await tap('Get the newest version', 6000);
      shot('update-2');
    });
  }

  if (!only || only === 'pages') {
    await step('full, page by page', async () => {
      await seed();
      await start(9000, true);
      shot('cover');
      await tap(/, level \d+$/, 1800);
      await tap(/^Today, tab/, 2000);
      shot('today-1');
      shell('input swipe 540 1800 540 600 400');
      await sleep(900);
      shot('today-2');
      shell('input swipe 540 1800 540 600 400');
      await sleep(900);
      shot('today-3');
      for (const tab of ['Train', 'Alter', 'Money', 'Progress']) {
        await tap(new RegExp(`^${tab}, tab`), 2200);
        shot(`${tab.toLowerCase()}-1`);
        shell('input swipe 540 1800 540 600 400');
        await sleep(900);
        shot(`${tab.toLowerCase()}-2`);
      }
    });
    await step('hold a habit, and its tips', async () => {
      await tap(/^Today, tab/, 1500);
      for (let i = 0; i < 4; i += 1) shell('input swipe 540 700 540 1900 200');
      await sleep(900);
      const row = await reach(/^Skincare/);
      shell(`input swipe ${row.x - 200} ${row.y} ${row.x - 200} ${row.y} 900`);
      await sleep(1200);
      shot('hold-menu');
      await tap('Tips', 1800);
      shot('tips');
      await back();
      shot('tips-closed');
      if (!running()) throw new Error('back closed the app');
    });
    await step('settings', async () => {
      for (let i = 0; i < 9 && !find('Settings'); i += 1) {
        shell('input swipe 540 700 540 1900 200');
        await sleep(700);
      }
      await tap('Settings', 1800);
      shot('settings');
      await back();
    });
    await step('log a food, with the keyboard', async () => {
      await tap(/^Train, tab/, 1500);
      for (let i = 0; i < 4; i += 1) shell('input swipe 540 700 540 1900 200');
      await sleep(700);
      await tap(/Food$/, 1500);
      shot('food');
      await tap(/^(\+|＋|Add|Log).*(food|Breakfast|Lunch|Snack|Dinner)?/i, 1800);
      shot('food-add');
      const field = find(/^Search foods/); // not the first field: the page behind has one too
      if (field) {
        shell(`input tap ${Math.round(field.x)} ${Math.round(field.y)}`);
        await sleep(900);
        shell("input text 'rice'");
        await sleep(3500);
        shot('food-search');
      }
      await back();
      await back();
    });
  }

  if (!only || only === 'share') {
    // What it leaves in its cache to hand over, newest first.
    const made = (kind) => shell(`find /data/data/${APP}/cache -name '${kind}' | head -1`).trim();
    const touch = async (what, wait) => {
      const node = await reach(what, 14);
      shell(`input tap ${Math.round(node.x)} ${Math.round(node.y)}`);
      await sleep(wait);
    };
    await step('a month card, sent as a picture', async () => {
      await seed();
      await start(9000);
      await tap(/^Alter, tab/, 2000);
      await touch(/ card, \d+ of \d+ days perfect$/, 2500);
      shot('card');
      await tap('Share', 6000);
      shot('card-share');
      const file = made('alter-*.png');
      if (!file) throw new Error('no picture was made');
      adb('pull', file, path.join(out, 'card-sent.png'));
      await back();
      await back();
    });
    await step('a backup, as a file', async () => {
      await start(3000);
      await tap(/^Today, tab/, 1500);
      for (let i = 0; i < 9 && !find('Settings'); i += 1) {
        shell('input swipe 540 700 540 1900 200');
        await sleep(700);
      }
      await tap('Settings', 1800);
      await touch('Your data', 1800);
      await tap('Save a backup', 6000);
      shot('backup-share');
      const file = made('*.json');
      if (!file) throw new Error('no file was made');
      adb('pull', file, path.join(out, '..', 'backup.json'));
      const text = fs.readFileSync(path.join(out, '..', 'backup.json'), 'utf8');
      const kept = JSON.parse(text);
      log('     the backup:', path.basename(file), text.length, 'letters,', (kept.habits ?? kept.state?.habits ?? kept.data?.habits)?.length, 'habits');
      await back();
      await back();
    });
  }

  if (!only || only === 'films') {
    const press = (node) => shell(`input tap ${Math.round(node.x)} ${Math.round(node.y)}`);
    const top = async () => {
      for (let i = 0; i < 4; i += 1) shell('input swipe 540 700 540 1900 200');
      await sleep(900);
    };
    await step('the garden day by day, and its bar', async () => {
      await seed();
      await start(9000);
      await tap(/^Progress, tab/, 2000);
      await tap(/^Watch your garden grow/, 2500);
      shot('garden-1');
      const day = () => Number(/^Day (\d+)\./.exec(find(/^Day \d+\./)?.label || '')?.[1]);
      await tap(/^Pause$/, 700).catch(() => {});
      const date = find(/^\d+ \w+ 20\d\d$/);
      // Along the bar, and well off it on the way, as a thumb goes.
      const y = Math.round(date.bottom + 60);
      const from = day();
      shell(`input swipe 200 ${y} 850 ${y + 160} 900`);
      await sleep(900);
      const far = day();
      shell(`input swipe 850 ${y} 300 ${y - 120} 900`);
      await sleep(900);
      const near = day();
      shot('garden-2');
      log('     days on the bar:', from, far, near);
      if (!(far > near)) throw new Error('the bar does not follow the finger');
      await back();
    });
    await step('the year and the week, as films', async () => {
      for (const [name, door] of [['year', /^Your 20\d\d\. /], ['week', /^(Last week|Your week)\. /]]) {
        await top();
        press(await reach(door));
        await sleep(3500);
        shot(`${name}-1`);
        for (let page = 2; page <= 9; page += 1) {
          shell('input tap 900 1200');
          await sleep(1600);
          if (page % 3 === 0) shot(`${name}-${page}`);
        }
        if (!running()) throw new Error(`the ${name} closed the app`);
        await back();
        await sleep(800);
      }
    });
    await step('the wallet, and a finger along its line', async () => {
      await tap(/^Money, tab/, 1800);
      await tap(/Wallet$/, 1800);
      shot('wallet-1');
      const line = find(/^Your total, /);
      if (!line) throw new Error('no line');
      shell(`input swipe 250 ${Math.round(line.y)} 700 ${Math.round(line.y)} 1500`);
      await tap(/^(past year|1Y)$/, 1200);
      shot('wallet-2');
      shell('input swipe 540 1800 540 600 400');
      await sleep(900);
      shot('wallet-3');
    });
    await step('hold a plus, and trade the challenge', async () => {
      await tap(/^Today, tab/, 1800);
      await top();
      press(await reach(/^Focus timer/));
      await sleep(2200);
      const minutes = () => Number(/^Focus length: (\d+)/.exec(find(/^Focus length: \d+ minutes$/)?.label || '')?.[1]);
      const before = minutes();
      const plus = find(/^Longer, /);
      if (plus) shell(`input swipe ${Math.round(plus.x)} ${Math.round(plus.y)} ${Math.round(plus.x)} ${Math.round(plus.y)} 1800`);
      await sleep(700);
      shot('focus');
      log('     minutes, before and after holding:', before, minutes());
      if (!(minutes() > before + 5)) throw new Error('holding + adds nothing more than a tap');
      await back();
      // A line that opens it, or the card itself when it already counts.
      const card = await reach(/^(This week’s challenge|Swap)$/);
      press(card);
      await sleep(1200);
      if (![card.text, card.label].includes('Swap')) press(await reach(/^Swap$/));
      await sleep(1200);
      shot('trade');
      await tap('Swap it', 1500);
      shot('traded');
      if (find('Swap it') || find('Swap')) throw new Error('it can still be swapped');
      await reach(/Did it$/);
    });
  }

  if (!only || only === 'keyboard') {
    await step('the keyboard in a small window', async () => {
      await seed();
      await start(9000);
      await tap(/^Today, tab/, 1500);
      const more = await reach(/^Add a habit/);
      shell(`input tap ${Math.round(more.x)} ${Math.round(more.y)}`);
      await sleep(1200);
      const own = await reach(/own|yourself|custom/i, 6);
      shell(`input tap ${Math.round(own.x)} ${Math.round(own.y)}`);
      await sleep(2000);
      shot('keyboard-window');
      shell("input text 'Juggling'");
      await sleep(900);
      shot('keyboard-window-typed');
      await back();
      await back();
    });
    await step('the keyboard in a sheet', async () => {
      await seed();
      await start(8000);
      await tap(/^Today, tab/, 1500);
      const row = await reach(/^Skincare/);
      shell(`input swipe ${row.x - 200} ${row.y} ${row.x - 200} ${row.y} 900`);
      await sleep(1200);
      await tap('Tips', 1800);
      const add = await reach(/Add your own/, 20);
      shell(`input tap ${Math.round(add.x)} ${Math.round(add.y)}`);
      await sleep(2500);
      shot('keyboard-sheet');
      shell("input text 'Mask'");
      await sleep(900);
      shot('keyboard-sheet-typed');
      await back();
      for (let i = 0; i < 3; i += 1) shell('input swipe 540 700 540 1900 250');
      await sleep(900);
      shot('sheet-pulled-down');
    });
    await step('a workout, with its numbers', async () => {
      await seed((state) => {
        const today = Object.keys(state.training.sessions).sort().pop();
        delete state.training.sessions[today];
      });
      await start(8000);
      await tap(/^Train, tab/, 1800);
      shot('workout-0');
      await tap(/^Start/, 2500);
      shot('workout-1');
      fs.writeFileSync(path.join(out, 'workout-1.txt'), seen().filter((n) => n.text || n.label).map((n) => `${n.kind} | ${n.text} | ${n.label}`).join('\n'));
      const field = seen().filter((n) => /EditText/.test(n.kind)).pop();
      if (field) {
        shell(`input tap ${Math.round(field.x)} ${Math.round(field.y)}`);
        await sleep(2000);
        shot('workout-keyboard');
      }
    });
  }

  if (!only || only === 'board') {
    // Somebody starts a group from here, the app joins it, and each sees the other.
    let friend = null;
    await step('the leaderboard, with a real group', async () => {
      const load = require(path.resolve('.github/native-check/load.cjs'));
      const scores = { ...load('board').myScores(load('demo').demoState(load('store').migrateForTests, 'check', new Date(), 7).training, load('dates').dayKey(new Date())) };
      friend = await ask('', 'POST', { name: 'Robot', scores });
      await seed((state) => {
        state.board = null;
      });
      await start(9000);
      await tap(/^Train, tab/, 1800);
      const row = await reach(/^(Friends|Compete with friends)\. /);
      shell(`input tap ${Math.round(row.x)} ${Math.round(row.y)}`);
      await sleep(1800);
      shot('board-1');
      fs.writeFileSync(path.join(out, 'board-1.txt'), seen().filter((n) => n.text || n.label).map((n) => `${n.kind} | ${n.text} | ${n.label}`).join('\n'));
      const [name, code] = [find('Your name in the group'), find('Code of the group')];
      if (!name || !code) throw new Error('no place to write the name and the code');
      shell(`input tap ${Math.round(name.x)} ${Math.round(name.y)}`);
      await sleep(600);
      shell("input text 'Android'");
      await sleep(400);
      shell(`input tap ${Math.round(code.x)} ${Math.round(code.y)}`);
      await sleep(600);
      shell(`input text '${friend.code}'`);
      await sleep(600);
      shot('board-2');
      await back(); // the keyboard
      await tap(/^Join/, 6000);
      shot('board-3');
      const { members } = await ask(`/${friend.code}/scores`, 'POST', { name: 'Robot', scores }, friend.key);
      log('     in the group, on the server:', members.map((m) => m.name).join(', '));
      if (!members.some((m) => m.name === 'Android')) throw new Error('the app never got to the server');
      if (!saved().board?.members?.some((m) => m.name === 'Robot')) throw new Error('the app does not have the friend');
    });
    // Both leave, so nothing of the test stays on the server.
    await step('leaving the group', async () => {
      const link = await reach(/^Leave the group$/);
      shell(`input tap ${Math.round(link.x)} ${Math.round(link.y)}`);
      await sleep(1200);
      shot('board-4');
      await tap(/^Leave$/, 5000);
      const { members } = await ask(`/${friend.code}/scores`, 'POST', { name: 'Robot', scores: {} }, friend.key);
      log('     left in the group:', members.map((m) => m.name).join(', '));
      if (members.some((m) => m.name === 'Android') || saved().board) throw new Error('it is still in the group');
    });
    if (friend) await ask(`/${friend.code}/me`, 'DELETE', null, friend.key).catch(() => {});
  }

  if (!only || only === 'health') {
    await step('steps, sleep and workouts from Health Connect', async () => {
      const today = await seed((state) => {
        const days = Object.keys(state.sleep).sort();
        delete state.sleep[days[days.length - 1]];
        delete state.body.weights[Object.keys(state.body.weights).sort().pop()];
      }).then(() => shell('date +%F').trim());
      shell(`am broadcast -n ${APP}/expo.modules.alterhealth.SampleReceiver --include-stopped-packages`);
      await sleep(6000);
      // Asked for the way a person is asked.
      for (const kind of ['STEPS', 'SLEEP', 'WEIGHT', 'BODY_FAT', 'HYDRATION', 'EXERCISE', 'ACTIVE_CALORIES_BURNED', 'TOTAL_CALORIES_BURNED', 'HEART_RATE'])
        shell(`pm revoke ${APP} android.permission.health.READ_${kind} || true`);
      await stop();
      await start(9000);
      await tap(/^Today, tab/, 1500);
      await tap('Settings', 1800);
      const row = await reach(/^Sync with Health/);
      shot('health-row');
      shell(`input tap ${Math.round(row.x)} ${Math.round(row.y)}`);
      await sleep(1500);
      // By its name: Today, behind the page, has a switch too.
      const toggle = seen().find((n) => /Switch/.test(n.kind) && n.label === 'Sync with Health' && n.bottom > n.top);
      if (!toggle) throw new Error('no switch on the Health page');
      if (find(/Apple Watch/)) throw new Error('it talks about the Apple Watch');
      shell(`input tap ${Math.round(toggle.x)} ${Math.round(toggle.y)}`);
      await sleep(4000);
      // Health Connect introduces itself the first time any app asks.
      if (find('Get started')) await tap('Get started', 3000);
      shot('health-asks');
      fs.writeFileSync(path.join(out, 'health-asks.txt'), seen().filter((n) => n.text || n.label).map((n) => `${n.kind} | ${n.text} | ${n.label}`).join('\n'));
      await tap(/^Allow all/, 1200);
      await tap('Allow', 8000);
      shot('health-on');
      const { last, error, unread } = JSON.parse(value('alter-rebirth-health'));
      log('     came in:', JSON.stringify(Object.fromEntries(Object.entries(last).map(([kind, { text }]) => [kind, text]))), error || '', unread.join(' '));
      const { sleep: nights, nutrition } = saved();
      log('     the night:', JSON.stringify(nights[today]), 'exercise:', JSON.stringify(nutrition.exercise[today]));
      if (last.steps?.text !== '9,321') throw new Error(`steps: ${last.steps?.text}`);
      if (nutrition.exercise[today]?.[0]?.kcal !== 377) throw new Error('the run did not bring its calories');
      if (nights[today]?.bed !== '23:40' || nights[today]?.wake !== '07:25') throw new Error('the night did not come in');
      await back();
      await back();
      await sleep(800);
      shot('health-today');
    });
  }

  if (!only || only === 'data') {
    await step('what you log is still there after closing', async () => {
      await seed();
      await start(8000);
      await tap(/^Today, tab/, 1500);
      const done = () => Object.values(saved().completions).reduce((sum, day) => sum + day.length, 0);
      const before = done();
      // Not one that ticks itself: those open what they need instead.
      const open = () => seen().filter((n) => /CheckBox/.test(n.kind) && /^(Creatine|Read|Skincare|Meditate)/.test(n.label) && n.y > 300 && n.y < 1900);
      let circles = open();
      for (let i = 0; i < 6 && !circles.length; i += 1) {
        shell('input swipe 540 1700 540 1000 400');
        await sleep(900);
        circles = open();
      }
      log('     circles on the screen:', circles.map((n) => n.label || n.text).join(' / '));
      if (!circles.length) throw new Error('no circle to tick');
      // The name opens the habit's page; the circle at the end of the row ticks it, held.
      const y = Math.round(circles[0].y);
      shell(`input swipe 950 ${y} 950 ${y} 1200`);
      await sleep(2500);
      const after = done();
      shot('ticked');
      await stop();
      await start(8000);
      if (after === before || done() !== after) throw new Error(`ticks: ${before}, then ${after}, opened again ${done()}`);
    });
    await step('years of data', async () => {
      // More than the 2 MB Android can read in one value.
      const letters = await seed((state) => {
        state.journal = { ...state.journal };
        for (let i = 400; i < 1900; i += 1) state.journal[new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)] = { text: 'A long day, written down. 🙂 '.repeat(90) };
      });
      const before = Object.keys(saved().journal).length;
      await start(12000);
      // So many days written about are worth a few levels.
      if (find(/^Keep /)) await tap(/^Keep /, 1500);
      await tap(/^Today, tab/, 1500);
      shot('years');
      const circle = seen().find((n) => /CheckBox/.test(n.kind) && n.y > 300 && n.y < 1900);
      if (circle) shell(`input swipe 950 ${Math.round(circle.y)} 950 ${Math.round(circle.y)} 1200`);
      await sleep(2500);
      const now = savedText();
      log('     letters before and after:', letters, now.length);
      if (Object.keys(JSON.parse(now).journal).length < before) throw new Error('days were lost');
    });
  }

  if (!only || only === 'remind') {
    await step('a reminder arrives', async () => {
      await seed((state) => {
        state.reminders = { ...state.reminders, on: true };
      });
      await start(9000);
      const planned = () => shell(`dumpsys alarm | grep -c 'tag=.*${APP}' || true`).trim();
      let waited = 9;
      for (; planned() === '0' && waited < 60; waited += 5) await sleep(5000);
      log('     alarms planned:', planned(), 'after', waited, 'seconds');
      if (planned() === '0') shot('reminders-none');
      shell('input keyevent 3');
      // Hours go by: whatever was planned for them comes now.
      shell('settings put global auto_time 0');
      const from = Number(shell('date +%s').trim());
      shell(`date @${from + 9 * 3600}`);
      await sleep(9000);
      const list = shell('dumpsys notification --noredact');
      const own = list.split('NotificationRecord(').filter((x) => x.includes(`pkg=${APP}`));
      log('     came:', own.map((x) => /android\.title=\S+ \((.*)\)/.exec(x)?.[1]).join(' / ') || 'none');
      shell('cmd statusbar expand-notifications');
      await sleep(2500);
      shot('reminders');
      shell('cmd statusbar collapse');
      shell(`date @${Number(shell('date +%s').trim()) - 9 * 3600}`);
      if (!own.length) throw new Error('no reminder came');
    });
  }

  if (!only || only === 'widget') {
    await step('habits are ticked on the Home Screen, with the app closed', async () => {
      await seed();
      await start(9000);
      await tap(/^Today, tab/, 2000);
      for (let i = 0; i < 9 && !find('Settings'); i += 1) {
        shell('input swipe 540 700 540 1900 300');
        await sleep(600);
      }
      await tap('Settings', 2500);
      await reach(/^Habits on your Home Screen/);
      shot('widget-1-settings');
      await tap(/^Habits on your Home Screen/, 4000);
      shot('widget-2-asks');
      await tap(/^Add( to home screen| automatically)?$/i, 4000);
      if (find(/^Habits on your Home Screen/)) throw new Error('it still offers the widget');
      shell('input keyevent 3');
      await sleep(3000);
      shot('widget-3-home');
      const circles = () => seen().filter((n) => /, (not )?done$/.test(n.label));
      const say = () => circles().map((n) => n.label).join(' | ') || 'none';
      log('     circles:', say());
      shell(`am kill ${APP}`);
      await sleep(2000);
      if (running()) shell(`kill -9 $(pidof ${APP})`); // Android itself keeps an app it needs for the widget
      await sleep(1000);
      log('     the app is', running() ? 'still open' : 'closed');
      const press = async (from, to) => {
        const began = Date.now();
        await tap(from, 200);
        for (let i = 0; i < 12 && !find(to); i += 1) await sleep(700);
        if (!find(to)) throw new Error(`the touch did nothing: ${say()}`);
        log('    ', to, 'after', ((Date.now() - began) / 1000).toFixed(1), 's');
      };
      await press('Creatine, not done', 'Creatine, done');
      shot('widget-4-ticked');
      await press('Creatine, done', 'Creatine, not done');
      await press('Creatine, not done', 'Creatine, done');
      // Midnight goes by with the app closed.
      const day = shell('date +%Y-%m-%d').trim();
      const from = Number(shell('date +%s').trim());
      shell(`settings put global auto_time 0; am kill ${APP}`);
      const toMidnight = new Date(`${day}T23:59:50`).getTime() / 1000 - from;
      let jumped = 0;
      shell(`date @${from + toMidnight}`);
      for (let i = 0; i < 6 && !find('Creatine, not done'); i += 1) await sleep(5000);
      // Android may take up to ten minutes with it (HabitsWidgetHome.kt), never the hour it once could.
      if (!find('Creatine, not done')) {
        log('     not at midnight itself, so ten minutes later');
        shell(`date @${Number(shell('date +%s').trim()) + 11 * 60}`);
        jumped = 11 * 60;
        for (let i = 0; i < 8 && !find('Creatine, not done'); i += 1) await sleep(5000);
      }
      shot('widget-5-new-day');
      log('     after midnight:', say());
      const fresh = !!find('Creatine, not done');
      shell(`date @${Number(shell('date +%s').trim()) - toMidnight - jumped}`);
      await start(9000);
      await sleep(3000);
      const now = saved();
      const creatine = now.habits.find((h) => h.name === 'Creatine').id;
      if (!now.completions[day]?.includes(creatine)) throw new Error('the app does not know of the tick');
      log('     the app has it, at', now.tickedAt[day][creatine]);
      shot('widget-6-app');
      if (!fresh) throw new Error('yesterday was still on it after midnight');
      shell('input keyevent 3');
      await sleep(2500);
      shot('widget-7-home');
      const middle = circles()[0];
      if (!middle) throw new Error('it went away');
    });
  }

  if (!only || only === 'photos') {
    await step('progress photos: the camera, three poses, and what stays on the phone', async () => {
      const folder = `/data/data/${APP}/files/progress`;
      const press = (node) => shell(`input tap ${Math.round(node.x)} ${Math.round(node.y)}`);
      const kept = () => shell(`ls ${folder} 2>/dev/null || true`).trim().split(/\s+/).filter(Boolean);
      await seed();
      shell(`rm -rf ${folder}`);
      await start(9000);
      await tap(/^Today, tab/, 2000);
      const row = await reach(/^Progress photo/);
      shell(`input tap ${Math.round(row.x)} ${Math.round(row.y)}`);
      await sleep(2500);
      shot('photos-1-first');
      press(await reach(/^Take the first$/));
      await sleep(2500);
      shot('photos-2-asks');
      if (find(/^Allow the camera$/)) {
        await tap(/^Allow the camera$/, 2500);
        await tap(/^(While using the app|Only this time)$/i, 6000);
      }
      shot('photos-3-camera');
      await tap(/^Timer, 10 seconds/, 600);
      for (const pose of ['front', 'side', 'back']) {
        await tap(/^Take it in 3 seconds/, 9000);
        shot(`photos-4-${pose}`);
        await tap(/^Keep it$/, 3500);
        if (!kept().some((name) => name.includes(pose))) throw new Error(`no file for ${pose}: ${kept().join(', ') || 'none'}`);
      }
      shot('photos-5-page');
      log('     files:', shell(`ls -s ${folder}`).trim().replace(/\s+/g, ' '));
      const left = shell(`find /data/data/${APP}/cache -name '*.jpg' 2>/dev/null || true`).trim();
      if (left) throw new Error(`photos left in the temporary files: ${left}`);
      await sleep(1500);
      const now = saved();
      const habit = now.habits.find((h) => h.name === 'Progress photo').id;
      const day = shell('date +%Y-%m-%d').trim();
      if (!now.completions[day]?.includes(habit)) throw new Error('its habit is not ticked');
      if (/-(front|side|back)-\d+\.jpg/.test(savedText())) throw new Error('a photo is named in the saved data');
      // They are still there after closing the app, and out of focus again.
      await stop();
      await start(9000);
      await tap(/^Today, tab/, 2000);
      press(await reach(/^Progress photo/));
      await sleep(2500);
      shot('photos-6-hidden');
      await reach(/^Show your photos$/);
    });
  }

  if (!only || only === 'speed') {
    await step('how long it takes to open, and the memory it asks for', async () => {
      const motion = (on) => shell(['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'].map((scale) => `settings put global ${scale} ${on ? 1 : 0}`).join('; '));
      const memory = () => Math.round(Number(/TOTAL PSS:\s+(\d+)/.exec(shell(`dumpsys meminfo ${APP}`))?.[1] || 0) / 1024);
      await seed();
      const opens = [];
      for (let i = 0; i < 3; i += 1) {
        await stop();
        opens.push(Number(/TotalTime: (\d+)/.exec(shell(`am start -W -n ${APP}/.MainActivity`))?.[1] || 0));
        await sleep(6000);
      }
      log('     first picture after, ms:', opens.join(', '));
      await start(3000);
      const tabs = {};
      for (const tab of ['Today', 'Train', 'Alter', 'Money', 'Progress']) tabs[tab] = find(new RegExp(`^${tab}, tab`));
      motion(true);
      try {
        const said = [];
        for (let round = 0; round < 3; round += 1)
          for (const [tab, { x, y }] of Object.entries(tabs)) {
            shell(`input tap ${Math.round(x)} ${Math.round(y)}`);
            await sleep(1500);
            shell('input swipe 540 1700 540 700 300; input swipe 540 1700 540 700 300; input swipe 540 700 540 1700 200; input swipe 540 700 540 1700 200');
            await sleep(1200);
            said.push(`${tab} ${memory()}`);
          }
        log('     memory, MB:', said.join(', '));
        const last = Number(said[said.length - 1].split(' ')[1]);
        if (last > 900) throw new Error(`too much memory: ${last} MB`);
      } finally {
        motion(false);
      }
    });
  }

  if (!only || only === 'random') {
    await step('two thousand taps at random', async () => {
      // Without a network: nothing of this may reach the real leaderboard.
      // And without the phone's own panel, which a finger from the top edge pulls over the app.
      shell('svc wifi disable; svc data disable; cmd statusbar collapse; cmd statusbar send-disable-flag statusbar-expansion');
      // With motion, like a real phone: some mistakes only happen while a page is still closing. Reading the screen needs it still.
      const motion = (on) => shell(['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'].map((scale) => `settings put global ${scale} ${on ? 1 : 0}`).join('; '));
      try {
        await seed();
        adb('logcat', '-b', 'crash', '-c');
        for (let round = 1; round <= 10; round += 1) {
          // Closed and opened again on another tab each time, or it stays in the first page it can't leave.
          await stop();
          await start(6000);
          await tap(new RegExp(`^${['Today', 'Train', 'Alter', 'Money', 'Progress'][round % 5]}, tab`), 1200);
          motion(true);
          shell(`monkey -p ${APP} --pct-touch 74 --pct-motion 16 --pct-nav 0 --pct-majornav 6 --pct-syskeys 0 --pct-appswitch 0 --pct-anyevent 0 --pct-trackball 0 --pct-flip 0 --pct-pinchzoom 4 --throttle 110 -s ${round * luck} 220 || true`);
          motion(false);
          await sleep(1500);
          shot(`random-${round}`);
          const crash = adb('logcat', '-b', 'crash', '-d', '-v', 'raw').trim();
          if (crash.includes(APP)) {
            fs.writeFileSync(path.join(out, 'random-crash.txt'), crash.slice(0, 20000));
            throw new Error(`it crashed in round ${round}: ${crash.split('\n').find((line) => /Exception|Error/.test(line)) || ''}`);
          }
          // A page that never stands still (the lighthouse) can't be read: the picture above tells then.
          let stuck = null;
          try { stuck = find(/^Your data is still on this phone/); } catch { log(`     round ${round}: a page in motion, only its picture`); }
          if (stuck) throw new Error(`round ${round} ended on the crash screen`);
        }
        log('     habits after it:', saved().habits.length);
      } finally {
        motion(false);
        shell('cmd statusbar send-disable-flag none; svc wifi enable; svc data enable');
      }
    });
  }

  if (!only) {
    await step('with motion, the alter is alive', async () => {
      for (const scale of ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale']) shell(`settings put global ${scale} 1`);
      await seed();
      await start(9000, true);
      shot('alive-1');
      await sleep(1500);
      shot('alive-2');
      if (fs.readFileSync(path.join(out, 'alive-1.png')).equals(fs.readFileSync(path.join(out, 'alive-2.png')))) throw new Error('nothing moved');
      // Up with the finger, as a person leaves the cover.
      shell('input swipe 540 1900 540 600 250');
      await sleep(2500);
      shot('alive-3');
    });
  }

  fs.writeFileSync(path.join(out, 'log.txt'), adb('logcat', '-d', '-v', 'time', '*:S', 'ReactNativeJS:V', 'ReactNative:W', 'AndroidRuntime:E').slice(-60000));
  fs.writeFileSync(path.join(out, 'report.txt'), `${report.join('\n')}\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  fs.writeFileSync(path.join(out, 'report.txt'), `${report.join('\n')}\nended: ${e.stack}\n`);
  console.error(e);
  process.exit(1);
});
