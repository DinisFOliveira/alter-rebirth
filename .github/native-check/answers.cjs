/**
 * node .github/native-check/answers.cjs <the app's data folder> <bundle id>: what the app wrote down after testReminders
 * pressed the buttons of three reminders with the app closed. Fails when an answer got lost.
 */
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./load.cjs');

const { dayKey } = load('dates');
const [, , data, bundle] = process.argv;
const KEY = 'alter-rebirth-state-v2';
const folder = path.join(data, 'Library/Application Support', bundle, 'RCTAsyncLocalStorage_V1');
// AsyncStorage keeps what is long in a file of its own.
const state = JSON.parse(JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'))[KEY] ?? fs.readFileSync(path.join(folder, createHash('md5').update(KEY).digest('hex')), 'utf8'));
const today = dayKey();
const id = (name) => state.habits.find((h) => h.name === name).id;
const times = state.tickedAt?.[today] || {};
let failed = 0;
const check = (fine, text) => {
  if (!fine) failed = 1;
  console.log(`${fine ? 'ok  ' : 'FAIL'} ${text}`);
};
for (const name of ['Creatine', 'Read']) check(state.completions[today]?.includes(id(name)), `Did both: ${name} is ticked, at ${times[id(name)]}`);
const back = (state.prefs.later || []).find((x) => x.day === today && x.ids.includes(id('Skincare')));
const wait = back ? Math.round((back.at - Date.now()) / 60000) : null;
check(wait > 30 && wait <= 60, `In an hour: Skincare comes back in ${wait} minutes`);
check(state.prefs.dropped?.day === today && state.prefs.dropped.ids.includes(id('Protein')), 'Not today: Protein is left alone today');
check(!state.completions[today]?.includes(id('Skincare')) && !state.completions[today]?.includes(id('Protein')), 'neither of those two is ticked');
process.exit(failed);
