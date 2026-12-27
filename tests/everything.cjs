/** Calls every function of the app that works on the whole state, and says which ones throw or give NaN. */
const fs = require('fs');
const { inRoot } = require('./harness.cjs');

/** Files that talk to the phone, the store or the screen: they have tests of their own. */
const NOT_SUMS =
  /^(store|saved|health|reminders|backup|toast|links|nav|now|tickSound|useHabitTick|alertBox|slowClock|sheets|components|foodApi|t212|shareDrawing|memo|liveRest|barcode|pdfText|inflate|theme|demo|moneyUi|planUi)\.js$/;
const TAKES_STATE = /^\s*(async )?function \w*\(state\b|^\s*\(?state\b/;
const SECOND_PARAMETER = /\(\s*state\s*,\s*(\{?\s*\w+)/;
const IS_A_DAY = /^(today|day|key|now|from|to|)$/;

/** [name, call(state, day)] for each of them. */
function stateFunctions(app) {
  const files = fs.readdirSync(inRoot('src/features')).filter((name) => /^[a-z]\w*\.js$/.test(name) && !NOT_SUMS.test(name));
  return files.flatMap((name) =>
    Object.entries(app.feature(name)).flatMap(([exported, fn]) => {
      if (typeof fn !== 'function' || fn.length > 2 || !TAKES_STATE.test(fn.toString())) return [];
      const second = (fn.toString().match(SECOND_PARAMETER) || [])[1] || '';
      if (!IS_A_DAY.test(second)) return [];
      return [[`${name.slice(0, -3)}.${exported}`, (state, day) => fn(state, second === 'now' ? new Date() : day)]];
    }),
  );
}

/** What goes wrong with this state on this day, one line each. */
function problemsWith(functions, state, day) {
  const problems = [];
  for (const [name, call] of functions) {
    try {
      const wrong = JSON.stringify(call(state, day))?.match(/.{0,40}(NaN|undefined|Invalid Date).{0,20}/);
      if (wrong) problems.push(`${name} gives ${wrong[0]}`);
    } catch (error) {
      problems.push(`${name} throws ${error.message.slice(0, 90)}`);
    }
  }
  return problems;
}

module.exports = { problemsWith, stateFunctions };
