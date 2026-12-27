/** Protects the widget of the alter: the style and the alter you wear, a small enough picture for every look, and sleeping at your hours. */
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const { createApp, hasFile } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
if (!hasFile('src/features/widgetData.js')) return void test.skip('widgets are not on this branch');
const app = createApp();
const { dates, feature } = app;
const widgetData = feature('widgetData');
const { ALTER_IMAGES } = feature('alterImages');
const today = '2026-12-24';

/** What the widget shows at a level and in a mood. */
let level = 8;
let mood = 'calm';
let perfect = false;
const W2 = createApp({
  mocks: {
    './progression': { progression: () => ({ level, todayPerfect: perfect, missedYesterday: false }) },
    './insights': { alterMood: () => ({ key: mood }) },
  },
}).feature('widgetData');
const lookOf = (prefs, x = {}) => W2.alterLook({ prefs, seenStage: 7, bestStage: 7, ...x }, today, today);
test('the style and the alter you wear', () => {
  assert.equal(lookOf({}).figure, 'default-8-calm', 'nothing chosen: Alter');
  assert.equal(lookOf({ alterStyle: 'nope' }).figure, 'default-8-calm');
  assert.equal(lookOf({ alterStyle: 'minimal' }).figure, 'minimal-8-calm');
  assert.equal(lookOf({ alterStyle: 'themed' }).figure, 'themed-8-calm');
  assert.equal(lookOf({ alterStyle: 'mythic' }).figure, 'angel-8-calm', 'Angel took the place of Mythic');
  assert.equal(lookOf({ alterStyle: 'themed', alterStage: 3 }).figure, 'themed-4-calm', 'the one equipped');
  assert.equal(lookOf({ alterStyle: 'themed', alterStage: 3 }).label, 'Your alter: Kindled, level 8');
  assert.equal(lookOf({ alterStage: 9 }).figure, 'default-8-calm');
  assert.equal(lookOf({ alterStyle: 'themed' }, { seenStage: 6, bestStage: 6 }).figure, 'themed-7-calm', 'a new alter stays a secret');
  assert.notDeepEqual(lookOf({ alterStyle: 'themed' }).glow, lookOf({ alterStyle: 'default' }).glow);
  const all = { seenStage: 9, bestStage: 9 };
  assert.notDeepEqual(lookOf({ alterStage: 5 }, all).glow, lookOf({ alterStage: 9 }, all).glow, 'each level has its own light');
});

test('a picture for every look, and none unused', () => {
  const seen = new Set();
  for (const alterStyle of ['default', 'minimal', 'themed', 'angel'])
    for (let s = 0; s < 10; s++)
      for (const next of ['tired', 'calm', 'proud', 'fire']) {
        level = s + 1;
        mood = next;
        perfect = next === 'fire';
        for (const asleep of [false, true]) {
          const worn = W2.alterLook({ prefs: { alterStyle }, seenStage: s, bestStage: s }, today, today, asleep);
          assert.ok(ALTER_IMAGES[worn.figure], worn.figure);
          seen.add(worn.figure);
          assert.ok(worn.glow.every((g) => /^#[0-9a-f]{6}$/i.test(g)));
        }
      }
  perfect = false;
  assert.equal(seen.size, Object.keys(ALTER_IMAGES).length, 'every picture is used');
});

test('the eye of a shadow burns on a perfect day, and only then', () => {
  const eyes = (next, done, asleep) => {
    level = 8;
    [mood, perfect] = [next, done];
    const { figure } = W2.alterLook({ prefs: {}, seenStage: 7, bestStage: 7 }, today, today, asleep);
    perfect = false;
    return figure.split('-')[2];
  };
  assert.equal(eyes('fire', true), 'bright');
  assert.equal(eyes('proud', true), 'bright', 'with a record too');
  assert.equal(eyes('proud', false), 'calm', 'a record alone is not a perfect day');
  assert.equal(eyes('tired', false), 'tired');
  assert.equal(eyes('fire', true, true), 'asleep');
});

test('pictures small enough for iOS, with see-through edges', () => {
  for (const f of new Set(Object.values(ALTER_IMAGES))) {
    const b = fs.readFileSync(f);
    assert.equal(b.slice(8, 12).toString(), 'WEBP');
    assert.equal(b.slice(12, 16).toString(), 'VP8X');
    assert.ok(b[20] & 16, 'see-through');
    assert.equal(b.readUIntLE(24, 3) + 1, 540);
    assert.ok(b.length < 130000, f + ' ' + b.length);
  }
});

const sleep = feature('sleep');
const { nowHHMM } = feature('clock');
const demo = demoPerson(app);
const moments = (s, now) =>
  widgetData
    .alterMoments(s, now)
    .map((m) => `${m.day.slice(8)} ${nowHHMM(m.date)}${m.asleep ? ' z' : ''}`)
    .join(', ');
test('at any minute of the next two days it sleeps when the app says so', () => {
  for (const [bed, wake] of [
    ['23:00', '07:30'],
    ['00:30', '08:00'],
    ['22:07', '06:10'],
    ['01:00', '03:00'],
  ])
    for (const t of ['10:00', '23:30', '00:00', '05:00']) {
      const now = new Date(`2026-12-25T${t}:00`);
      const person = { ...demo, reminders: { ...demo.reminders, schedule: { bed, wake } } };
      const entries = widgetData.alterMoments(person, now);
      assert.equal(+entries[0].date, +now);
      for (let i = 1; i < entries.length; i++) assert.ok(entries[i].date > entries[i - 1].date);
      // at any minute of the next two days the last entry says the same as the app
      for (let k = 0; k < 2880; k += 7) {
        const d = new Date(+now + k * 60000);
        const last = entries.filter((x) => x.date <= d).pop();
        assert.equal(last.asleep, sleep.isAsleep(person, nowHHMM(d)), bed + ' ' + d);
        assert.equal(last.day, dates.dayKey(d));
      }
      assert.ok(entries.length <= 10);
    }
});

test('without hours, and the night the clocks go back', () => {
  const noHours = { ...demo, reminders: {} };
  assert.ok(widgetData.alterNight(noHours).bed);
  // the night the clocks go back
  const person = { ...demo, reminders: { ...demo.reminders, schedule: { bed: '23:00', wake: '07:30' } } };
  assert.ok(moments(person, new Date('2026-10-24T20:00:00')).includes('25 06:30'));
});

test('every look has a sleeping picture', () => {
  {
    for (const style of ['default', 'minimal', 'themed', 'angel'])
      for (let g = 0; g < 10; g++) {
        const wearing = { ...demo, prefs: { ...demo.prefs, alterStyle: style, alterStage: g }, seenStage: 9 };
        const look = widgetData.alterLook(wearing, '2026-12-25', '2026-12-25', true);
        assert.ok(look.figure in ALTER_IMAGES, look.figure);
      }
  }
});
