/** Protects the garden and the fire: they grow with every tick, the sky follows the season, and any past day can be shown. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const { shiftDay } = dates;
const today = '2026-12-26';
setNow(today, '15:00');
const demos = [7, 42, 99].map((seed) => demoPerson(app, today, seed));
setNow(today, '15:00');

test('a flame is the alter’s own hue, only deeper', () => {
  const { flameColor } = feature('fire');
  const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const strongest = (hex) => channels(hex).indexOf(Math.max(...channels(hex)));
  for (const hex of ['#FF6A5C', '#3FD0E8', '#FFC845', '#B57CFF']) {
    assert.match(flameColor(hex), /^#[0-9A-F]{6}$/);
    assert.equal(strongest(flameColor(hex)), strongest(hex));
    assert.ok(Math.min(...channels(flameColor(hex))) < Math.min(...channels(hex)), `${hex} is no deeper`);
  }
  for (const hex of ['#EDE8FF', '#D5DCE8', '#8A8AA0']) assert.equal(flameColor(hex), hex, 'a pale one stays pale');
});

test('the fire grows with every tick, full only on a perfect day, low at night', () => {
  const fire2 = feature('fire');
  const program = feature('program');
  for (const s of demos) {
    let person2 = { ...s, completions: { ...s.completions, [today]: [] } };
    let last = fire2.dayFire(person2, today);
    const order = s.habits.map((h) => h.id);
    for (const id of order) {
      person2 = { ...person2, completions: { ...person2.completions, [today]: [...person2.completions[today], id] } };
      const power = fire2.dayFire(person2, today);
      assert.ok(power >= last - 1e-9, 'less fire after a tick');
      last = power;
    }
    const fire = fire2.fireOf(person2, today);
    assert.equal(fire.full, program.isPerfectDay(person2, today));
    assert.ok(fire2.fireOf(person2, today, true).power < fire.power && !fire2.fireOf(person2, today, true).full);
    assert.ok(fire.power <= 1);
    const star = fire2.starOf(person2, today);
    assert.ok(star >= 0 && star <= 1);
  }
  assert.equal(fire2.flames(0), null);
  for (const power of [0.05, 0.3, 0.6, 0.8, 1])
    for (const o of [{}, { from: 44 }, { from: 44, long: 0.72 }]) {
      const drawn = fire2.flames(power, o);
      assert.equal(drawn.back.length, 3);
      assert.equal(drawn.core.length, 2);
      assert.ok(!/NaN|undefined|Infinity/.test(JSON.stringify([drawn, fire2.embers(power)])));
    }
});

test('seasons, sunrise and the sky at any hour', () => {
  const gardenSky = feature('gardenSky');
  assert.deepEqual(
    [1, 2, 3, 5, 6, 8, 9, 11, 12].map((m) => gardenSky.seasonAt(new Date(2026, m - 1, 15)).name),
    ['winter', 'winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter'],
  );
  assert.ok(gardenSky.sunTimes(new Date(2026, 5, 21)).set - gardenSky.sunTimes(new Date(2026, 5, 21)).rise > 14);
  assert.ok(gardenSky.sunTimes(new Date(2026, 11, 21)).set < 18);
  for (let m = 0; m < 12; m++)
    for (const h of [0, 6, 9, 13, 18, 21]) {
      const sky = gardenSky.skyAt(new Date(2026, m, 10, h));
      assert.ok(!/NaN|undefined/.test(JSON.stringify(sky)), m + ' ' + h);
    }
});

test('the garden on any day of the plan', () => {
  const gardenDays = feature('gardenDays');
  const habitStats = feature('habitStats');
  for (const s of demos) {
    const list = s.habits.map((habit) => ({ habit, stats: habitStats.habitStats(s, habit, today) }));
    const from = gardenDays.firstDay(list, today);
    assert.ok(from < today);
    const { news, perfects } = gardenDays.gardenNews(s, list, from, today);
    assert.ok(Object.keys(news).length > 3);
    assert.ok(perfects[today] > 10);
    for (const { stats } of list) {
      assert.equal(gardenDays.statsOn(stats, shiftDay(from, -1)), null);
      if (!stats.first) continue;
      const last = gardenDays.statsOn(stats, today);
      assert.equal(last.stage, stats.stage, 'the last day is today');
      let total = 0;
      for (let d = stats.first; d <= today; d = shiftDay(d, 9)) {
        const drawn = gardenDays.statsOn(stats, d);
        assert.ok(drawn && drawn.strength >= 0 && drawn.strength <= 100 && drawn.lean >= 0 && drawn.lean <= 1);
        assert.ok(drawn.total >= total);
        total = drawn.total;
      }
    }
  }
});
