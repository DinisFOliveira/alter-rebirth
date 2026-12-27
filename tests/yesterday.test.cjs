/** Protects what the app asks about yesterday: only habits really left open, nothing on days off, nothing about a habit made today. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const dayBack = feature('dayBack');
const { shiftDay } = dates;
const today = '2026-12-26';
setNow(today, '15:00');
const demos = [7, 42, 99].map((seed) => demoPerson(app, today, seed));
setNow(today, '15:00');

test('habits left open yesterday', () => {
  for (const s of demos) {
    const left = dayBack.leftYesterday(s, today);
    assert.ok(Array.isArray(left));
    const yesterday = shiftDay(today, -1);
    for (const h of left) assert.ok(!(s.completions[yesterday] || []).includes(h.id));
    const allDone = {
      ...s,
      completions: { ...s.completions, [yesterday]: s.habits.map((h) => h.id) },
      water: { ...s.water, [yesterday]: 9000 },
    };
    assert.equal(dayBack.leftYesterday(allDone, today).filter((h) => !h.kind && !h.parts).length, 0);
    assert.equal(dayBack.leftYesterday({ ...s, vacations: [{ from: yesterday, to: yesterday, why: 'ill' }] }, today), null);
    assert.equal(dayBack.leftYesterday({ ...s, program: { ...s.program, judgeFrom: today } }, today), null);
  }
});

test('a weekly habit is only asked about when the week needs it', () => {
  for (const s of demos) {
    const yesterday = shiftDay(today, -1);
    const climbing = { id: 'gymX', name: 'Climbing', emoji: '🧗', stat: 'body', per: 'week', times: 2 };
    const done = {
      ...s,
      habits: [...s.habits, climbing],
      completions: { ...s.completions, [yesterday]: s.habits.map((h) => h.id) },
      water: { ...s.water, [yesterday]: 9000 },
    };
    const left = dayBack.leftYesterday(done, today) || [];
    const week = feature('habitWeek').weekOf(done, climbing, yesterday);
    assert.ok(left.some((h) => h.id === 'gymX') === !week.met);
    assert.equal(
      dayBack.askedYesterday(
        done,
        left.filter((h) => h.id === 'gymX'),
        today,
      ),
      week.due ? 1 : 0,
      'a day of rest is not left',
    );
  }
});

test('a habit made today', () => {
  {
    const id = Date.now().toString(36) + 'abcde';
    assert.equal(dayBack.bornOn({ id }), today);
    assert.equal(dayBack.bornOn({ id: 'demo-Read' }), null);
    const s = { ...demos[0], habits: [...demos[0].habits, { id, name: 'New one', emoji: '⭐', stat: 'mind' }] };
    assert.ok(!dayBack.leftYesterday(s, today).some((h) => h.id === id), 'made today: yesterday knows nothing of it');
  }
});
