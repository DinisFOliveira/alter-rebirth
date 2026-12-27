/** Protects the Apple Health page: it lists exactly what the app reads and saves, and its made-up readings make sense at any hour. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const { healthSample } = feature('healthSample');
const healthData = feature('healthData');

test('the last day saved', () => {
  assert.equal(healthData.lastSaved(undefined), null);
  assert.equal(healthData.lastSaved({}), null);
  assert.equal(healthData.lastSaved({ '2026-12-20': 'x', '2026-12-23': 'x', '2026-12-24': '' }), '2026-12-23');
});

test('the page and the code list the same things', () => {
  const page = readSource('src/features/HealthSheet.js');
  const health = readSource('src/features/health.js');
  const listed = (n) =>
    [...page.match(new RegExp('const ' + n + ' = .*\\[\\n([\\s\\S]*?)\\n\\]'))[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed('WRITES'), [...health.match(/sent: \{ (food.*?) \}, \/\//)[1].matchAll(/(\w+): \{/g)].map((m) => m[1]).sort());
  assert.deepEqual(listed('READS'), [...readSource('src/features/healthData.js').matchAll(/put\('(\w+)'/g)].map((m) => m[1]).sort());
  for (const hour of [0, 6, 12, 23]) {
    const now = new Date(2026, 11, 24, hour, 30);
    const sample = healthSample(now);
    for (const k in sample.last) {
      assert.ok(sample.last[k].at <= now.getTime(), k + hour);
      assert.ok(healthData.whenCame(sample.last[k].at, now));
    }
    assert.ok(listed('READS').includes(Object.keys(sample.last)[0]));
    for (const k of Object.keys(sample.sent)) assert.ok(listed('WRITES').includes(k));
  }
});

test('Android has the same functions as the iPhone, and knows the exercises by the same numbers', () => {
  const swift = readSource('modules/alter-health/ios/AlterHealthModule.swift');
  const kotlin = readSource('modules/alter-health/android/src/main/java/expo/modules/alterhealth/AlterHealthModule.kt');
  const functions = (code) => [...code.matchAll(/Function\("(\w+)"\)/g)].map((m) => m[1]).sort();
  assert.ok(functions(swift).length > 15);
  assert.deepEqual(functions(kotlin), functions(swift));
  const { ACTIVITY } = feature('healthExercise');
  const numbers = [...kotlin.matchAll(/EXERCISE_TYPE_\w+ to (\d+)/g)].map((m) => Number(m[1]));
  assert.ok(numbers.length > 40);
  for (const n of numbers) assert.ok(ACTIVITY[n], String(n));
  // What counts as strength, cardio and stretching is the same on both.
  const cases = { STRENGTH: 'strengthTraining', CARDIO: 'cardioTraining', STRETCH: 'stretchTraining' };
  for (const name of Object.keys(cases)) for (const n of kotlin.match(new RegExp(`val ${name} = setOf\\((.*)\\)`))[1].split(',')) assert.ok(ACTIVITY[Number(n)], `${name} ${n}`);
});

test('what only the iPhone has is not drawn on Android', () => {
  const guard = { WatchTrain: /ANDROID \? null : $/, ScreenTimeCard: /(HAS_SHORTCUTS && .*|page === 'scroll' \? )$/ };
  for (const file of ['HealthSheet', 'HabitPage', 'SettingsSheet']) {
    const code = readSource(`src/features/${file}.js`);
    for (const [name, before] of Object.entries(guard)) for (const line of code.split('\n')) if (line.includes(`<${name} `)) assert.match(line.slice(0, line.indexOf(`<${name} `)), before, `${file}: ${name}`);
  }
  // Its page in Settings opens from a row the iPhone alone has.
  assert.match(readSource('src/features/SettingsSheet.js'), /HAS_SHORTCUTS && \{ key: 'scroll'/);
});
