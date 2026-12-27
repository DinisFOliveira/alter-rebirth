/** Protects the rules where nothing is lost: offered after several falls, no XP taken while on, no trace when switched on and off the same day. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature, store } = app;
const gentle = feature('gentle');
const progression = feature('progression');
const { shiftDay } = dates;
const today = '2026-12-26';
setNow(today, '15:00');
const demos = [7, 42, 99].map((seed) => demoPerson(app, today, seed));
setNow(today, '15:00');

test('nothing to lose, when asked for', () => {
  {
    const person = store.migrate({
      ...demos[0],
      completions: Object.fromEntries(Object.entries(demos[0].completions).map(([d, l]) => [d, d >= shiftDay(today, -14) ? [] : l])),
      parts: {},
      vacations: [],
      badDays: {},
      pauses: {},
    });
    const before = progression.progression(person, today);
    assert.ok(before.relapses.length >= 3, before.relapses.join());
    assert.ok(gentle.gentleAsk(person, before.relapses, today).falls >= 3);
    assert.equal(
      gentle.gentleAsk({ ...person, prefs: { ...person.prefs, gentleAsked: shiftDay(today, -10) } }, before.relapses, today),
      null,
    );
    assert.ok(gentle.gentleAsk({ ...person, prefs: { ...person.prefs, gentleAsked: shiftDay(today, -61) } }, before.relapses, today));
    const gentleOn = { ...person, program: { ...person.program, xpRules: gentle.withGentle(person.program.xpRules, true, today) } };
    assert.equal(gentle.gentleAsk(gentleOn, before.relapses, today), null);
    const later = shiftDay(today, 20);
    setNow(later, '12:00');
    const normalXp = progression.progression(person, later);
    const gentleXp = progression.progression(gentleOn, later);
    assert.ok(gentleXp.xp >= progression.progression(gentleOn, today).xp, 'nothing taken');
    assert.ok(gentleXp.xp > normalXp.xp);
    assert.equal(gentleXp.relapses.filter((d) => d > today).length, 0);
    setNow(today, '15:00');
    assert.deepEqual(
      gentle.withGentle(gentle.withGentle([{ from: '2026-01-01', key: progression.NEW_RULES }], true, today), false, today),
      [{ from: '2026-01-01', key: progression.NEW_RULES }],
      'on and off the same day leaves no trace',
    );
  }
});
