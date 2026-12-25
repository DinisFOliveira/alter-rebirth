/**
 * node .github/native-check/seed.cjs <the app's data folder> <bundle id>: the made-up data of demo.js where
 * AsyncStorage keeps it on the iPhone, for an app built as it goes to the App Store, which has no made-up data.
 */
const fs = require('node:fs');
const path = require('node:path');
const load = require('./load.cjs');

const { migrateForTests } = load('store');
const { demoState } = load('demo');
const { dayKey } = load('dates');
const { REMINDERS } = load('remindersConfig');
const [, , data, bundle] = process.argv;
const folder = path.join(data, 'Library/Application Support', bundle, 'RCTAsyncLocalStorage_V1');
const state = { ...demoState(migrateForTests, 'check', new Date(), 7), demo: null };
// REMIND=1: reminders a few minutes from now, two of them together, and the check at the end of the day (testReminders).
if (process.env.REMIND) {
  const now = new Date();
  const at = (minutes) => new Date(now.getTime() + minutes * 60000).toTimeString().slice(0, 5);
  const asks = { Creatine: at(7), Read: at(7), Skincare: at(9), Protein: at(11) };
  const today = dayKey(now);
  const open = state.habits.filter((h) => asks[h.name]).map((h) => h.id);
  state.completions[today] = (state.completions[today] || []).filter((id) => !open.includes(id));
  delete state.parts[today];
  const off = Object.fromEntries(REMINDERS.filter((r) => r.key !== 'core').map((r) => [r.key, true]));
  state.reminders = { ...state.reminders, on: true, off: { ...state.reminders?.off, ...off } };
  state.prefs = { ...state.prefs, dropped: null, later: [], nudges: Object.fromEntries(state.habits.map((h) => [h.id, asks[h.name] ?? 'off'])) };
}
// BLUR=1: with the wallet blurred.
if (process.env.BLUR) state.prefs = { ...state.prefs, hideMoney: true, moneyView: 'wallet' };
fs.mkdirSync(folder, { recursive: true });
fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({ 'alter-rebirth-state-v2': JSON.stringify(state) }));
