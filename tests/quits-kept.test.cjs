/** Protects the money a quit keeps: what is spent from it leaves the month alone, undo gives it back, and it asks at the right time. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { feature, open, state } = app;
const quitRules = feature('quitRules');
const money = feature('money');

const today = '2026-12-26';
setNow(today, '15:00');
const demos = [7, 42, 99].map((seed) => demoPerson(app, today, seed));
setNow(today, '15:00');

test('spending and undoing money kept by a quit', () => {
  {
    open({ ...demos[0] });
    let actions = open();
    const now = () => Date.now();
    const quit = () => state().quits.find((q) => q.perDay);
    let kept = quitRules.keptOf(state(), quit(), now());
    assert.ok(kept.total > 0 && kept.free >= 0 && kept.free <= kept.total, JSON.stringify(kept));
    const spentMonth = money.monthSummary(state(), today).spent;
    const id = quit().id;
    const freeBefore = kept.free;
    const undo = actions.spendKept({ name: 'Dinner', amount: 5, quitId: id });
    kept = quitRules.keptOf(state(), quit(), now());
    assert.equal(kept.used >= 5, true);
    assert.ok(Math.abs(kept.free - (freeBefore - 5)) < 0.02 || kept.free <= freeBefore - 5 + 0.02, JSON.stringify([freeBefore, kept]));
    assert.equal(money.monthSummary(state(), today).spent, spentMonth, 'the month pays nothing');
    undo();
    assert.ok(Math.abs(quitRules.keptOf(state(), quit(), now()).free - freeBefore) < 0.02, 'undone');
    actions = open();
    actions.keepKept(id, freeBefore);
    assert.ok(!quitRules.asksKept(quit(), { free: freeBefore }));
    assert.ok(!quitRules.asksKept(quit(), { free: freeBefore * 1.9 }));
    assert.ok(quitRules.asksKept(quit(), { free: Math.max(20, freeBefore * 2) }));
    assert.ok(!quitRules.asksKept({}, { free: 9.9 }));
    actions = open();
    actions.seeKept(id, kept.total);
    assert.equal(quitRules.newlyKept(quit(), kept.total), 0);
    assert.equal(quitRules.newlyKept(quit(), kept.total + 3), 3);
    assert.equal(quitRules.newlyKept({ perDay: 2 }, 50), 2, 'never looked at: only the last day');
  }
});
