/** Protects the first week of someone new: seven days with nothing to lose, then strikes, and nothing changes for who was already here. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const app = createApp();
const { dates, feature, store } = app;
const gentle = feature('gentle');
const newcomer = feature('newcomer');
const { NEW_RULES, progression } = feature('progression');
const { wantsBackup } = feature('BackupCard');
const copy = (value) => JSON.parse(JSON.stringify(value));
const day = (n) => dates.shiftDay('2026-12-28', n);

// Two perfect days, then nothing at all.
setNow(day(0), '10:00');
const CORE = ['a', 'b', 'c'];
const someoneNew = copy(store.makeDefaultState());
someoneNew.habits = CORE.map((id) => ({ id, name: id, emoji: 'x', stat: 'discipline' }));
someoneNew.program.coreIds = CORE;
someoneNew.program.coreHistory = [{ from: day(0), ids: CORE }];
someoneNew.completions = { [day(0)]: CORE, [day(1)]: CORE };
const on = (n) => {
  setNow(day(n));
  return progression(copy(someoneNew), day(n));
};

test('a new install starts with gentle rules, and the usual ones from the eighth day', () => {
  assert.deepEqual(someoneNew.program.xpRules, [
    { from: day(0), key: 'gentle', soft: true },
    { from: day(7), key: NEW_RULES, soft: true },
  ]);
});

test('seven days with nothing to lose', () => {
  const { xp } = on(2);
  assert.ok(xp > 0);
  for (let n = 2; n <= 7; n++) {
    const now = on(n);
    assert.deepEqual([now.lost, now.strikes, now.xp], [0, 0, xp], `day ${n}`);
    if (n < 7) assert.equal(now.missCost, 0, `day ${n}`);
    assert.equal(gentle.strikesFrom(someoneNew, day(n)), n < 7 ? day(7) : null, `day ${n}`);
  }
});

test('from the eighth day a miss costs, and three still relapse', () => {
  assert.ok(on(7).missCost > 0);
  const first = on(8);
  assert.equal(first.strikes, 1);
  assert.ok(first.lost > 0);
  assert.equal(on(10).relapses.length, 1);
});

test('opening the app again changes no rules, new or old', () => {
  setNow(day(3));
  assert.deepEqual(store.migrate(copy(someoneNew)).program.xpRules, someoneNew.program.xpRules);
  const old = copy(someoneNew);
  old.program.xpRules = [{ from: '2026-12-01', key: NEW_RULES, soft: true }];
  old.program.startDay = old.program.judgeFrom = '2026-12-01';
  assert.deepEqual(store.migrate(copy(old)).program.xpRules, old.program.xpRules);
  assert.equal(gentle.strikesFrom(old, day(3)), null);
});

test('the switch in Settings still works afterwards', () => {
  const { xpRules } = someoneNew.program;
  assert.equal(gentle.withGentle(xpRules, true, day(9)).at(-1).key, 'gentle');
  assert.equal(gentle.withGentle(xpRules, false, day(9)).at(-1).key, NEW_RULES);
});

test('who counts as new: seven days, and never with older days behind', () => {
  assert.equal(newcomer.isNewcomer(someoneNew, day(6)), true);
  assert.equal(newcomer.isNewcomer(someoneNew, day(7)), false);
  assert.equal(newcomer.isNewcomer({ ...someoneNew, completions: { '2026-11-01': CORE } }, day(1)), false, 'a backup brought back');
});

test('no word about backups until there is something to lose', () => {
  setNow(day(20));
  const ticked = (days) => Object.fromEntries(Array.from({ length: days }, (_, n) => [day(n), CORE]));
  assert.equal(wantsBackup({ ...someoneNew, completions: ticked(3) }), false);
  assert.equal(wantsBackup({ ...someoneNew, completions: ticked(4) }), true);
  const saved = (daysAgo) => ({ ...someoneNew, completions: ticked(4), lastBackupAt: Date.now() - daysAgo * 86400000 });
  assert.equal(wantsBackup(saved(13)), false);
  assert.equal(wantsBackup(saved(15)), true);
});
