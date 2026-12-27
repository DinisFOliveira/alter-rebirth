/** Protects your history: a workout keeps the name it was done with, whatever happens to the plan afterwards. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');
const training = createApp().feature('training');

test('a workout keeps its name when the plan changes, is renamed or is deleted', () => {
  const plan = { id: 'p1', name: 'Mine', days: [{ id: 'd1', name: 'Lower A', exercises: [{ name: 'Squat', sets: 3 }] }] };
  const done = training.makeSession(plan, 'd1');
  assert.equal(training.sessionName(done), 'Lower A');
  plan.days[0].name = 'Legs';
  plan.days.length = 0;
  assert.equal(training.sessionName(done), 'Lower A');
  assert.deepEqual(done.exercises.map((e) => e.name), ['Squat']);
});
