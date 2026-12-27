/** Protects quits (money kept, milestones) and the weekly social challenges, which never repeat too soon. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { dates, feature } = app;
const life = feature('life');
const { shiftDay } = dates;

const DAY = 864e5;
const now = Date.UTC(2026, 11, 23, 12);
test('money kept and the next milestone', () => {
  assert.equal(life.moneySaved({ startedAt: now - 3.5 * DAY, perDay: 5 }, now), 15);
  assert.equal(life.moneySaved({ startedAt: now - 3.5 * DAY, perDay: 5, kept: 40 }, now), 55);
  assert.equal(life.moneySaved({ startedAt: now, kept: 40 }, now), null);
  assert.equal(life.nextQuitMilestone({ startedAt: now - 31 * DAY }, now).label, '2 months');
  assert.equal(life.nextQuitMilestone({ startedAt: now - 400 * DAY }, now).label, '2 years');
  assert.equal(life.quitToCheer([{ id: 1, name: 'x', startedAt: now - 60.5 * DAY }], now).label, '2 months');
});

test('a year of social challenges, one a week', () => {
  const log = [];
  const seen = [];
  for (let w = 0; w < 40; w++) {
    const day = shiftDay('2026-12-23', 7 * w);
    const week = life.socialThisWeek({ social: { log } }, day);
    assert.ok(week.challenge?.text);
    assert.equal(week.step, w + 1);
    assert.equal(week.of, w < 12 ? 12 : null);
    seen.push(week.challenge.key);
    log.push({ day, key: week.challenge.key, ok: true });
    assert.equal(life.socialThisWeek({ social: { log } }, day).challenge.key, week.challenge.key);
  }
  assert.equal(new Set(seen.slice(0, 12)).size, 12);
  for (let i = 1; i < 40; i++) assert.notEqual(seen[i], seen[i - 1]);
  assert.equal(new Set(seen.slice(12, 18)).size, 6);
});
