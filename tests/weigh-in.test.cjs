/** Protects the weigh-in: the line after it, and that saving a weight ticks its habit. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { shiftDay } = app.dates;
const { isJump, weighLine } = app.feature('weighLine');
const today = '2026-12-25';
setNow(today);

test('a jump is explained by water, once, and nothing else is commented on', () => {
  const weekAt = (kg) => Object.fromEntries(Array.from({ length: 7 }, (_, i) => [shiftDay(today, -1 - i), kg]));
  assert.ok(weighLine(weekAt(74), today, 75.2).includes('water'), '+1.2 kg: water');
  assert.ok(weighLine(weekAt(74), today, 74.8) === '⚖️ 74.8 kg', '+0.8 kg: only the number');
  assert.ok(weighLine(weekAt(74), today, 72.5) === '⚖️ 72.5 kg', 'a drop: only the number, no lecture');
  assert.ok(weighLine({}, today, 80) === '⚖️ 80.0 kg', 'first weigh-in ever: only the number');
  assert.ok(
    !weighLine({ [shiftDay(today, -1)]: 74, [shiftDay(today, -2)]: 74 }, today, 76).includes('water'),
    'two weigh-ins are too few to say it',
  );
  assert.ok(!weighLine({ ...weekAt(74), [shiftDay(today, -1)]: 75.2 }, today, 75.4).includes('water'), 'said yesterday: quiet today');
  assert.ok(!isJump({ [shiftDay(today, -9)]: 70 }, today, 76), 'after weeks away: not called a jump');
});

test('saving a weight ticks Weigh in, and unticking keeps the weight', () => {
  const person = demoPerson(app, today, 1);
  const weighIn = person.habits.find((h) => h.name === 'Weigh in').id;
  delete person.body.weights[today];
  person.completions[today] = [];
  setNow(today, '09:00');
  app.open(person).logWeight(today, 75.1);
  assert.ok(
    app.state().completions[today].includes(weighIn) && app.state().body.weights[today] === 75.1,
    'saving ticks "Weigh in" and keeps the weight',
  );
  app.open().toggleHabit(weighIn, today);
  assert.ok(
    !app.state().completions[today].includes(weighIn) && app.state().body.weights[today] === 75.1,
    'unticked by hand: the weight stays, and the next tap ticks without asking again',
  );
});
