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

test('a challenge can be swapped, but never two weeks in a row', () => {
  const at = (day, swaps, log = []) => life.socialThisWeek({ social: { log, swaps } }, day);
  const first = at('2026-12-23', []);
  assert.ok(first.other && first.other.key !== first.challenge.key);
  const swaps = [{ day: '2026-12-23', key: first.other.key }];
  const after = at('2026-12-24', swaps);
  assert.equal(after.challenge.text, first.other.text);
  assert.equal(after.other, null, 'once a week');
  assert.equal(after.rested, false);
  const log = [{ day: '2026-12-25', key: after.challenge.key, ok: false }];
  assert.equal(at('2026-12-27', swaps, log).challenge.key, after.challenge.key, 'what you did is what it shows');
  const next = at('2026-12-28', swaps, log);
  assert.equal(next.other, null);
  assert.equal(next.rested, true, 'and it says why');
  assert.equal(next.step, 2);
  assert.ok(at('2027-01-04', swaps, log).other, 'the week after it can');
  const keys = life.SOCIAL_LADDER.flatMap((c) => [c.key, ...c.or.map((o) => o.key)]);
  assert.equal(new Set(keys).size, 36);
});

test('a week that ends without its challenge costs XP, once you knew about it', () => {
  const missed = (x = {}, away) => life.socialMissed({ program: { startDay: '2026-11-02' }, social: { from: '2026-12-14', log: [], ...x } }, '2026-12-20', away);
  assert.equal(missed(), true);
  assert.equal(missed({ log: [{ day: '2026-12-20', key: 'smile', ok: false }] }), false, 'going for it is enough');
  assert.equal(missed({ log: [{ day: '2026-12-13', key: 'smile', ok: true }] }), true, 'the one before does not count');
  assert.equal(missed({ from: '2026-12-21' }), false, 'before this rule');
  assert.equal(missed({ from: undefined }), false);
  assert.equal(missed({}, (d) => d >= '2026-12-17'), false, 'most of it away');
  assert.equal(life.socialMissed({ program: { startDay: '2026-12-16' }, social: { from: '2026-12-14', log: [] } }, '2026-12-20'), false, 'the week you started');
  assert.equal(life.socialMissed({ program: { startDay: '2026-11-02' }, social: { from: '2026-12-14', log: [] } }, '2026-12-19'), false, 'only when it ends');
  assert.equal(life.socialStart('2026-12-27'), '2026-12-28');
  assert.equal(life.socialStart('2026-12-28'), '2027-01-04');
});

test('what it costs is in the XP, and never with the gentle rules', () => {
  const { progression, SOCIAL_MISS } = feature('progression');
  const demo = feature('demo').demoState(feature('store').migrate, 'x', new Date(2026, 11, 23, 18), 7);
  const person = (x) => ({ ...demo, ...x });
  const social = { from: '2026-12-14', log: [] };
  const kept = progression(person({ social: { ...social, log: [{ day: '2026-12-01', key: 'smile', ok: true }, { day: '2026-12-15', key: 'thanks', ok: true }] } }), '2026-12-23');
  const not = progression(person({ social: { ...social, log: [{ day: '2026-12-01', key: 'smile', ok: true }, { day: '2026-12-02', key: 'thanks', ok: true }] } }), '2026-12-23');
  assert.equal(kept.xp - not.xp, SOCIAL_MISS);
  assert.ok(not.events.some((e) => e.type === 'social' && e.xp === -SOCIAL_MISS && e.day === '2026-12-20'));
  const today = progression(person({ social: { from: '2026-12-21', log: [] } }), '2026-12-23');
  assert.ok(!today.events.some((e) => e.type === 'social'), 'a week still going costs nothing');
});

test('a challenge you take back is there to do again', () => {
  const today = '2026-12-27'; // a Sunday
  const did = { log: [{ day: '2026-12-24', key: 'wave', ok: true }] };
  const at = (startDay, judgeFrom, social) => life.socialShows({ program: { startDay, judgeFrom }, social }, today);
  // The week you start has none, unless it is done or was taken back.
  assert.equal(at('2026-12-22', '2026-12-22', { log: [] }), null);
  assert.equal(at('2026-12-22', '2026-12-22', did), 'card');
  assert.equal(at('2026-12-22', '2026-12-22', { log: [], undone: today }), 'card');
  // Left alone for weeks it is a line, but never right after an Undo.
  assert.equal(at('2026-10-01', '2026-10-01', { log: [] }), 'line');
  assert.equal(at('2026-10-01', '2026-10-01', { log: [], undone: today }), 'card');
  assert.equal(at('2026-10-01', '2026-10-01', { log: [], undone: '2026-12-20' }), 'line');
  // And the button itself is what remembers it.
  const day = dates.dayKey();
  const after = app.act({ social: did }, 'undoSocial', '2026-12-24');
  assert.deepEqual({ ...after.social }, { log: [], undone: day });
});
