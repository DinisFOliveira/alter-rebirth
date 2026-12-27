/** The lightning of the shadows: it has to feel random, and never cover what is written under the figure. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const { feature } = createApp();
const { boltsFor, KINDS, stillStrikes, strike, MOST } = feature('bolts');

test('it never strikes twice in the same place', () => {
  for (const round of [true, false]) {
    let side = 0.5;
    const places = new Set();
    for (let i = 0; i < 400; i++) {
      const s = strike(side, { round, full: i % 2 === 0 });
      const away = Math.abs(s.side - side);
      assert.ok(Math.min(away, 1 - away) > 0.26, 'the next one is on another side');
      assert.ok(s.at[0] > -0.15 && s.at[0] < 1.15 && s.at[1] > -0.15, 'around the figure');
      assert.ok(s.at[1] < 0.93, 'not over what is written under it');
      assert.ok(round || s.at[1] > s.size * 0.4, 'nor over the name above it');
      assert.ok(s.kind >= 0 && s.kind < KINDS && s.size > 0.1 && s.size < 0.5 && s.wait > 0 && s.ms > 0);
      side = s.side;
      places.add(`${Math.round(s.at[0] * 5)},${Math.round(s.at[1] * 5)}`);
    }
    assert.ok(places.size > 12, `all around: ${places.size} places`);
  }
});

test('more of the day done, more lightning', () => {
  const many = [0, 0.25, 0.5, 0.75, 1].map((p) => boltsFor(p, p === 1));
  assert.deepEqual(many, [...many].sort((a, b) => a - b));
  assert.equal(many[0], 0);
  assert.equal(many[4], MOST);
});

test('a still figure always shows the same ones, apart from each other', () => {
  assert.deepEqual(stillStrikes(5, false), stillStrikes(5, false));
  assert.equal(new Set(stillStrikes(MOST, true).map((s) => s.turn)).size, MOST);
});
