/** Protects the streak on the Lock Screen: it says what the app says, today and on days the app is not opened. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, hasFile } = require('./harness.cjs');

if (!hasFile('src/features/widgetData.js')) return void test.skip('widgets are not on this branch');
const app = createApp();
const { dates, feature, store } = app;
const widgetData = feature('widgetData');
const program = feature('program');
const progression = feature('progression');
const wellbeing = feature('wellbeing');
const today = '2026-12-24';
const evening = setNow(today, '21:00').getTime();

const demo = feature('demo').demoState(store.migrate, 'x', new Date(), 7);
const later = (n) => dates.dayKey(dates.addDays(dates.parseDay(today), n));
const core = program.coreHabitIds(demo);
const withDone = (ids, x = {}) => ({ ...demo, completions: { ...demo.completions, [today]: ids }, ...x });
const timeOff = (why, ids) => ({ vacations: [{ from: '2026-12-20', to: '2026-12-30', why, ids }] });
const lineOf = (s) => {
  const p = widgetData.streakProps(s, today);
  for (const v of Object.values(p)) assert.ok(v != null && v === v);
  return `${p.done}/${p.total} ${p.line}`;
};
test('the line under it, on every kind of day', () => {
  assert.equal(lineOf(withDone([])), `0/${core.length} ${core.length} to a perfect day`);
  assert.equal(lineOf(withDone(core)), `${core.length}/${core.length} Perfect day ✓`);
  assert.equal(lineOf(withDone([core[0]], timeOff('exams', [core[0]]))), '1/1 Perfect day ✓');
  assert.equal(lineOf(withDone([], timeOff('exams', [core[0]]))), '0/1 1 to a perfect day');
  assert.equal(lineOf(withDone([], timeOff('holiday'))), '0/0 Time off');
  assert.equal(lineOf(withDone([], timeOff('ill'))), '0/0 Time off');
  {
    const rough = withDone([], { badDays: { [today]: {} } });
    const fewHabits = wellbeing.minimumIds(rough, today);
    assert.equal(lineOf(rough), `0/${fewHabits.length} ${fewHabits.length} to keep the day`);
    assert.equal(lineOf(withDone(fewHabits, { badDays: { [today]: {} } })), `${fewHabits.length}/${fewHabits.length} Day kept ✓`);
  }
  assert.equal(lineOf({ ...withDone([]), program: { ...demo.program, coreIds: [] } }), '0/0 No core habits yet');
});

test('four days ahead it still agrees with the app', () => {
  const cases = {
    perfect: withDone(core),
    nothing: withDone([]),
    'one short': withDone(core.slice(1)),
    holiday: withDone([], timeOff('holiday')),
    exams: withDone([core[0]], timeOff('exams', [core[0]])),
    rough: (() => {
      const s = withDone([], { badDays: { [today]: {} } });
      return withDone(wellbeing.minimumIds(s, today), { badDays: { [today]: {} } });
    })(),
  };
  for (const [k, s] of Object.entries(cases))
    for (let d = 0; d < 4; d++) {
      setNow(evening);
      const widget = widgetData.streakProps(s, later(d)).streak;
      setNow(later(d), '09:00');
      const nextDay = JSON.parse(JSON.stringify(s));
      assert.equal(widget, progression.progression(nextDay, later(d)).streak, `${k} +${d}`);
    }
});
