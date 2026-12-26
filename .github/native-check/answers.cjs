/**
 * node .github/native-check/answers.cjs <the app's data folder> <bundle id>: what the app wrote down after testReminders
 * pressed the buttons of three reminders with the app closed. Fails when an answer got lost.
 */
const load = require('./load.cjs');
const saved = require('./saved.cjs');

const { dayKey } = load('dates');
const state = saved(process.argv[2], process.argv[3]);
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
