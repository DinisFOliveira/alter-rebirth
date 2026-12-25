/**
 * node .github/native-check/snapshots.cjs <folder>, from the project: what the iPhone would send to the watch on
 * the made-up days of demo.js. The app's own code (watchData.js) writes it, so the tests on the watch also prove
 * that both sides still understand each other.
 */
const fs = require('node:fs');
const path = require('node:path');
const load = require('./load.cjs');

const { migrateForTests } = load('store');
const { demoState } = load('demo');
const { dayKey } = load('dates');
const { activeProgram, makeSession } = load('training');
const { watchSnapshot, withWatchActions } = load('watchData');

const out = process.argv[2];
const now = new Date();
const today = dayKey(now);
fs.mkdirSync(out, { recursive: true });
const write = (name, state) => {
  const snapshot = watchSnapshot(state, today);
  fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ water: { ml: 750, goal: 3000 }, ...snapshot }));
  return snapshot;
};

const whole = demoState(migrateForTests, 'check', now, 7);
const sessions = { ...whole.training.sessions };
delete sessions[today];
const { [today]: _, ...weights } = whole.body.weights;
const state = { ...whole, body: { ...whole.body, weights }, completions: { ...whole.completions, [today]: [] }, parts: { ...whole.parts, [today]: {} }, training: { ...whole.training, sessions }, water: { ...whole.water, [today]: 750 } };

// A day with nothing done but a little water, one with a single core habit missing, one in the middle of a workout, and
// somebody's first workout.
const { habits, alter } = write('day', state);
const tick = ({ key }) => JSON.stringify({ id: key, type: 'habit', day: today, key, done: true });
write('almost', { ...state, ...withWatchActions(state, habits.filter((h) => h.core).slice(1).map(tick), today) });
const program = activeProgram(state.training);
const workout = { [today]: makeSession(program, program.days[0].id) };
write('gym', { ...state, training: { ...state.training, sessions: { ...sessions, ...workout } } });
write('first', { ...state, training: { ...state.training, sessions: workout } });

const [style, stage, eyes] = alter.picture.split('-');
fs.copyFileSync(path.join('assets/alter', style, `${stage}-${eyes}.webp`), path.join(out, 'picture.webp'));
