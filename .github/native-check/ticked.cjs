/**
 * node .github/native-check/ticked.cjs <the app's data folder> <bundle id> <file with the habit's name>: did what testTicks
 * touched on the habits widget, with the app closed, get to the app? Fails when it got lost.
 */
const fs = require('node:fs');
const load = require('./load.cjs');
const saved = require('./saved.cjs');

const { dayKey } = load('dates');
const { HABIT_PARTS } = load('habitPresets');
const [, , data, bundle, file] = process.argv;
const state = saved(data, bundle);
const name = fs.readFileSync(file, 'utf8').trim();
const today = dayKey();
// The names on the widget are the habits' own; one in parts can be a part: "Skincare, evening".
const habit = state.habits.find((h) => h.name === name) || state.habits.find((h) => h.parts && name.startsWith(h.name));
const parts = habit?.parts ? state.parts?.[today]?.[habit.id] || [] : null;
const done = !!habit && (state.completions[today]?.includes(habit.id) || !!parts?.length);
console.log(`${done ? 'ok  ' : 'FAIL'} ${name}: ${done ? `ticked in the app too, at ${state.tickedAt?.[today]?.[habit.id] ?? 'no time'}` : 'not ticked in the app'}${parts ? ` (${parts.length} of ${HABIT_PARTS[habit.parts].length} parts)` : ''}`);
process.exit(done ? 0 : 1);
