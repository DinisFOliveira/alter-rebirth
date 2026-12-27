/** Protects focus blocks (their figures in the sky, hours, blocks left early) and quits (clean time after slips): nothing reached is ever lost. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, open, state } = app;
const focusRules = feature('focusRules');
const life = feature('life');
const quitRules = feature('quitRules');
const alter = feature('alter');
const MIN = 6e4;
const DAY = 864e5;
const today = '2026-12-23';
setNow(today);
const ago = (n) => dates.shiftDay(today, -n);

const startedAt = dates.parseDay(today).getTime() + 10 * 36e5;
const timer = { mode: 'focus', startedAt: startedAt, endsAt: startedAt + 50 * MIN };
const now = Date.now();
const quit = { id: 'q', name: 'Smoking', startedAt: now - 12.5 * DAY, bestMs: 0, resets: 0, perDay: 5 };
test('each figure is drawn whole, and only grows', () => {
  assert.equal(focusRules.FIGURES.length, 16);
  assert.equal(new Set(focusRules.FIGURES.map((f) => f.name)).size, 16);
  for (const f of focusRules.FIGURES) {
    const used = new Set(f.lines.flat());
    f.stars.forEach(([x, y], i) => {
      assert.ok(used.has(i), f.name + ' star ' + i);
      assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, f.name);
    });
    assert.ok(f.stars.length >= 6 && f.stars.length <= 14);
    let n = 0;
    for (let p = 0; p <= 1.0001; p += 0.005) {
      const g = focusRules.drawnTo(f, Math.min(1, p));
      assert.ok(g.count >= n, f.name + ' shrinks at ' + p);
      assert.ok(!/NaN|undefined/.test(g.path));
      assert.ok(g.pen.every((v) => v >= 0 && v <= 100));
      n = g.count;
    }
    assert.equal(focusRules.drawnTo(f, 0).count, 1);
    assert.equal(focusRules.drawnTo(f, 0).path, '');
    assert.equal(focusRules.drawnTo(f, 1).count, f.stars.length);
    assert.ok(focusRules.drawnTo(f, 0.999).count <= f.stars.length);
    assert.equal(focusRules.drawnTo(f, undefined).count, 1);
  }
  // a figure for each block, none twice in a day; the block being drawn is the one that then hangs in the sky
  for (const day of ['2024-02-29', '2025-12-31', today]) {
    const s = new Set(Array.from({ length: 16 }, (_, i) => focusRules.figureOf(day, i).name));
    assert.equal(s.size, 16);
  }
});

test('blocks hang in the sky, also the ones left early', () => {
  let person = { focus: { [today]: 1 }, focusTime: { [today]: 25 } };

  const drawing = focusRules.nextFigure(person, today);
  assert.deepEqual(
    focusRules.skyOf({ ...person, ...life.withBlock(person, timer) }, today).map((x) => [x.figure.name, x.share]),
    [
      [focusRules.figureOf(today, 0).name, 1],
      [drawing.name, 1],
    ],
  );
  // left early: stays as far as it got, in its own turn; nothing for the first minute; blocks after it go on
  assert.deepEqual(focusRules.withLeft(person, timer, startedAt + 30000), {});
  assert.deepEqual(focusRules.withLeft(person, timer, startedAt - 5), {});
  let leftEarly = { ...person, ...focusRules.withLeft(person, timer, startedAt + 30 * MIN) };
  assert.deepEqual(leftEarly.focusLeft[today], [{ n: 1, p: 0.6 }]);
  assert.equal(leftEarly.focus[today], 1);
  assert.equal(leftEarly.focusTime[today], 25);
  assert.deepEqual(
    focusRules.skyOf(leftEarly, today).map((x) => [x.figure.name, x.share]),
    [
      [focusRules.figureOf(today, 0).name, 1],
      [drawing.name, 0.6],
    ],
  );
  let after = { ...leftEarly, ...life.withBlock(leftEarly, timer) };
  assert.deepEqual(
    focusRules.skyOf(after, today).map((x) => x.share),
    [1, 0.6, 1],
  );
  after = { ...after, ...focusRules.withLeft(after, timer, startedAt + 99 * MIN) };
  assert.deepEqual(
    focusRules.skyOf(after, today).map((x) => x.share),
    [1, 0.6, 1, 0.99],
  );
  assert.equal(focusRules.nextFigure(after, today).name, focusRules.figureOf(today, 4).name);
  assert.deepEqual(
    Object.keys(
      focusRules.withLeft({ focusLeft: { '2025-01-01': [{ n: 0, p: 0.5 }], [ago(3)]: [{ n: 0, p: 0.5 }] } }, timer, startedAt + 10 * MIN)
        .focusLeft,
    ),
    [ago(3), today],
  );
  assert.deepEqual(
    focusRules.skyOf({ focus: { [today]: 1 }, focusLeft: { [today]: [{ n: 9, p: 0.2 }] } }, today).map((x) => x.share),
    [1, 0.2],
  );
  assert.deepEqual(focusRules.skyOf({}, today), []);
});

test('time, hours and moons', () => {
  assert.equal(focusRules.timerShare(timer, startedAt - 1e9), 0);
  assert.equal(focusRules.timerShare(timer, startedAt + 25 * MIN), 0.5);
  assert.equal(focusRules.timerShare(timer, startedAt + 1e9), 1);
  assert.equal(focusRules.timerShare({ startedAt: 5, endsAt: 5 }, 5), 1);
  // numbers, blocks from before the minutes were kept included
  assert.equal(focusRules.focusTotal({}), 0);
  assert.equal(focusRules.focusTotal({ focus: { a: 2, b: 1 }, focusTime: { b: 90 } }), 140);
  assert.equal(focusRules.hoursCrossed(599, 600), 10);
  assert.equal(focusRules.hoursCrossed(600, 640), null);
  assert.equal(focusRules.hoursCrossed(0, 25), null);
  assert.equal(focusRules.hoursCrossed(599, 1600), 25);
  assert.deepEqual(
    focusRules.focusMoons(0).map((m) => m.share),
    [0, 0, 0, 0, 0, 0, 0],
  );
  const moons = focusRules.focusMoons(32 * 60);
  assert.deepEqual(
    moons.map((m) => m.share),
    [1, 1, 0.64, 0, 0, 0, 0],
  );
  assert.deepEqual(
    moons.map((m) => m.next),
    [false, false, true, false, false, false, false],
  );
  assert.ok(focusRules.focusMoons(7e4).every((m) => m.share === 1 && !m.next));
  for (const [m, t] of [
    [0, '0 min'],
    [59, '59 min'],
    [60, '1 h'],
    [65, '1 h 05'],
    [200, '3 h 20'],
  ])
    assert.equal(focusRules.focusText(m), t);
  for (const f of [0, 0.2, 0.5, 0.8, 1]) assert.ok(!/NaN/.test(focusRules.moonPath(9, 9, 8, f)));
  let week = focusRules.focusWeek({}, '2026-12-21', today);
  assert.equal(week.days.length, 7);
  assert.equal(week.usual, null);
  assert.equal(week.minutes, 0);
  assert.deepEqual(
    week.days.map((x) => x.future),
    [false, false, false, true, true, true, true],
  );
  const history = { focus: {}, focusTime: {} };
  for (let i = 0; i < 730; i++)
    if (i % 2) {
      history.focus[ago(i)] = 2;
      history.focusTime[ago(i)] = i < 3 ? 200 : 60;
    }
  week = focusRules.focusWeek(history, '2026-12-21', today);
  assert.equal(week.usual, 60);
  assert.equal(week.minutes, 200);
  assert.equal(focusRules.focusWeek({ focus: { [ago(5)]: 1, [ago(6)]: 1 } }, '2026-12-21', today).usual, null);
  assert.equal(focusRules.focusWeek({ focus: { [ago(5)]: 1, [ago(6)]: 1, [ago(7)]: 4 } }, '2026-12-21', today).usual, 50);
});

test('clean time, and slips that lose nothing', () => {
  assert.equal(quitRules.PIECES.length, life.QUIT_MILESTONES.length);
  let look = quitRules.quitLook(quit, now);
  assert.equal(look.built, 3);
  assert.equal(look.next.label, '2 weeks');
  assert.ok(Math.abs(look.next.value - 12.5 / 14) < 1e-9);
  assert.equal(look.total, look.ms);
  assert.equal(look.best, look.ms);
  assert.equal(look.saved, 60);
  assert.equal(look.again, false);
  for (const odd of [
    { id: 'x', name: 'Old', startedAt: now - 3 * DAY, resets: 2, bestMs: 20 * DAY },
    { id: 'x', name: 'Odd', startedAt: now - 3 * DAY },
    { id: 'x', name: 'Future', startedAt: now + DAY, bestMs: null },
  ]) {
    const x = quitRules.quitLook(odd, now);
    for (const v of [x.ms, x.total, x.best, x.built, x.next.value, x.next.left]) assert.ok(Number.isFinite(v), odd.name);
    assert.ok(x.ms >= 0);
  }
  assert.equal(quitRules.quitLook({ startedAt: now - 3 * DAY, resets: 2, bestMs: 20 * DAY }, now).total, 23 * DAY);
  assert.equal(quitRules.quitLook({ startedAt: now - 3 * DAY, resets: 0, bestMs: 20 * DAY }, now).total, 3 * DAY);
  assert.equal(quitRules.quitLook({ ...quit, startedAt: now - 800 * DAY }, now).next.label, '3 years');
  assert.equal(quitRules.quitLook({ startedAt: now, kept: 30 }, now).saved, 30);
  assert.equal(quitRules.quitLook({ startedAt: now }, now).saved, null);
  assert.deepEqual([0, 5 * MIN, 60 * MIN, 5 * 36e5, DAY, 47 * DAY].map(quitRules.bigTime), [
    ['0', 'min'],
    ['5', 'min'],
    ['1', 'hour'],
    ['5', 'hours'],
    ['1', 'day'],
    ['47', 'days'],
  ]);
  assert.equal(quitRules.clockText(3 * DAY + 4 * 36e5 + 7 * MIN + 33e3), '04:07:33');
  assert.equal(quitRules.clockText(-5), '00:00:00');
  assert.deepEqual([1, 30 * MIN, 44 * 36e5, 3.2 * DAY].map(quitRules.inTime), ['in 1 min', 'in 30 min', 'in 44 h', 'in 4 days']);
  assert.match(quitRules.cheerLine(quit, '1 week'), /half a tower/);
  assert.match(quitRules.cheerLine({ ...quit, cleanMs: 9 * DAY }, '1 day'), /winning/);
});

test('through the store: the timer, its round hours, and slips', () => {
  const store = feature('store');
  const initial = store.migrate({
    ...store.makeDefaultState(),
    habits: [],
    quits: [quit],
    focus: { [today]: 23 },
    focusTime: { [today]: 590 },
  });
  assert.deepEqual(initial.focusLeft, {});
  {
    const old = store.makeDefaultState();
    delete old.focusLeft;
    assert.deepEqual(store.migrate(old).focusLeft, {});
    assert.deepEqual(store.migrate({ ...old, focusLeft: null }).focusLeft, {});
    assert.equal(store.migrate({ ...old, focus: { [today]: 500 } }).prefs.focusParty, undefined, 'old hours are no news');
  }
  open(initial);
  const step = (f) => f(open());
  step((x) => x.startTimer('focus', 25));
  open({ ...state(), timer: { ...state().timer, startedAt: state().timer.startedAt - 10 * MIN, endsAt: state().timer.endsAt - 10 * MIN } });
  step((x) => x.stopTimer());
  assert.equal(state().timer, null);
  assert.equal(state().focusLeft[today][0].p, 0.4);
  step((x) => x.startTimer('break', 5));
  open({ ...state(), timer: { ...state().timer, startedAt: state().timer.startedAt - 2 * MIN } });
  step((x) => x.stopTimer());
  assert.equal(state().focusLeft[today].length, 1);
  step((x) => x.startTimer('focus', 25));
  step((x) => x.finishTimer());
  assert.equal(state().prefs.focusParty, 10);
  step((x) => x.setPref('focusParty', null));
  step((x) => x.startTimer('focus', 25));
  step((x) => x.finishTimer());
  assert.equal(state().prefs.focusParty, null, 'once');
  const before = alter.computeStats(state()).discipline;
  step((x) => x.resetQuit('q'));
  let slipped = state().quits[0];
  let after = quitRules.quitLook(slipped, Date.now());
  assert.equal(after.built, 3);
  assert.ok(after.ms < 5000);
  assert.ok(after.best >= 12.5 * DAY - 5000);
  assert.equal(after.saved, 60);
  assert.equal(alter.computeStats(state()).discipline, before);
  open({ ...state(), quits: [{ ...slipped, startedAt: slipped.startedAt - 4 * DAY }] });
  step((x) => x.resetQuit('q', 2));
  slipped = state().quits[0];
  after = quitRules.quitLook(slipped, Date.now());
  assert.ok(Math.abs(after.ms - 2 * DAY) < 5000);
  assert.ok(Math.abs(after.total - 16.5 * DAY) < 9000);
  assert.ok(after.best >= 12.5 * DAY - 5000);
  assert.equal(after.built, 4);
  assert.equal(slipped.resets, 2);
  assert.equal(slipped.kept, 70);
});
