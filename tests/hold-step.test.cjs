/** Holding a + or a −: one step for a tap, and more and more of them while it is held. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const { holdClock } = createApp({ globals: { setTimeout: (...a) => setTimeout(...a), clearTimeout: (...a) => clearTimeout(...a) } }).feature('holdClock');

const held = (t, ms) => {
  let steps = 0;
  const c = holdClock();
  c.use(() => (steps += 1));
  c.start();
  for (let at = 0; at < ms; at += 10) t.mock.timers.tick(10); // one timer sets the next
  c.stop();
  c.tap();
  t.mock.timers.tick(5000);
  return steps;
};

test('a tap is one step, held it runs, and it stops when let go', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  assert.equal(held(t, 80), 1, 'a tap');
  const one = held(t, 1000);
  const two = held(t, 2000);
  const three = held(t, 3000);
  assert.ok(one >= 3 && one <= 8, `in a second: ${one}`);
  assert.ok(two - one < three - two, 'faster and faster');
  assert.ok(three < 60, 'but one can still see where it is');
});
