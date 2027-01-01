/** Protects the habits widget: every habit shows in the order of the app, nothing moves when you tick one, and ticks made on it reach the app once. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, hasFile } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
if (!hasFile('src/features/widgetData.js')) return void test.skip('widgets are not on this branch');
const { draw, eachView, press, widgetOf } = require('./widget-engine.cjs');
const app = createApp();
const { feature } = app;
const widgetData = feature('widgetData');

const layout = widgetOf('HabitsWidget').layout;
const otherLayout = widgetOf('HabitsWidget', 'other').layout;
const TITLES = ['Morning', 'Daytime', 'Evening', 'This week'];
const groupsOf = (sizes, done = () => false) => {
  let k = 0;
  return sizes
    .map((n, g) => ({
      title: TITLES[g],
      habits: Array.from({ length: n }, () => {
        const j = k++;
        return { key: 'h' + j, icon: 'h' + j, emoji: 'x', short: 'X', done: done(j), core: j % 4 === 0, progress: j % 5 === 2 ? 0.4 : 0 };
      }),
    }))
    .filter((g) => g.habits.length);
};
const environment = (o) => ({
  widgetFamily: 'systemLarge',
  widgetContentMargins: { top: 16, bottom: 16, leading: 16, trailing: 16 },
  configuration: { habits: 'all', names: false, ...o },
});
const treeOf = (w, groups, o) => draw(w, { groups, empty: 'none' }, environment(o));
const circlesOf = (t) => {
  const out = [];
  eachView(t, (v) => {
    if (v.type === 'ImageView') out.push(v.props.uiImage);
  });
  return out;
};
/** All of them, in order, and never "+3". */
const shows = (sizes, o) => {
  const groups = groupsOf(sizes);
  const t = treeOf(layout, groups, o);
  const what = `${sizes} ${JSON.stringify(o || {})}`;
  const p = circlesOf(t);
  const core = groups.map((g) => ({ ...g, habits: g.habits.filter((h) => h.core) })).filter((g) => g.habits.length);
  const want = (o?.habits === 'core' && core.length ? core : groups).flatMap((g) => g.habits.map((h) => h.key));
  assert.deepEqual(p, want, 'all of them, in order: ' + what);
  assert.ok(!/"\+\d/.test(JSON.stringify(t)), 'no +N: ' + what);
};
test('every habit shows, in order, however many there are', () => {
  for (let x = 0; x <= 12; x += 3)
    for (let y = 0; y <= 12; y += 4) for (let z = 0; z <= 12; z += 4) for (let q = 0; q <= 12; q += 6) shows([x, y, z, q]);
  for (let x = 0; x <= 10; x += 5)
    for (let y = 1; y <= 10; y += 9)
      for (let z = 0; z <= 10; z += 5)
        for (let q = 0; q <= 10; q += 5) {
          shows([x, y, z, q], { names: true });
          shows([x, y, z, q], { habits: 'core' });
        }
  for (const s of [
    [30, 2, 1, 0],
    [14, 12, 9, 3],
    [25, 0, 0, 0],
    [20, 20, 0, 0],
    [13, 0, 0, 13],
    [18, 18, 18, 18],
    [0, 0, 0, 0],
    [1, 0, 0, 0],
  ])
    shows(s);
});

test('a habit of your own shows the picture of the emoji you picked, never the emoji in greys', () => {
  const { HABIT_EMOJIS, HABIT_ICONS } = feature('habitIcons');
  setNow('2026-12-26', '14:00');
  const state = demoPerson(app, '2026-12-26', 3);
  const mine = HABIT_EMOJIS.map((emoji, i) => ({ id: `zz${100 + i}`, name: `Mine ${i}`, emoji, stat: 'mind' }));
  const shown = widgetData.habitGroups({ ...state, habits: mine }, '2026-12-26', {}).flatMap((g) => g.habits);
  assert.equal(shown.length, mine.length);
  for (const h of shown) assert.ok(HABIT_ICONS[h.icon], h.emoji);
  assert.deepEqual(['🚗', '🎻', '🥁'].map((e) => shown.find((h) => h.emoji === e).icon), ['car', 'violin', 'drum']);
});

test('a tick moves nothing', () => {
  {
    const orderWith = (d) => circlesOf(treeOf(layout, groupsOf([10, 6, 8, 3], d))).join();
    const none = orderWith(() => false);
    for (let i = 0; i < 60; i++)
      assert.equal(
        orderWith((j) => (j * 7 + i) % 5 < i % 6),
        none,
        'a tick moves nothing',
      );
  }
});

test('it needs nothing from outside, and draws the same built for Hermes or not', () => {
  {
    assert.ok(!/require\(|_interop|_slicedToArray|_toConsumable/.test(layout + otherLayout), 'no helper from outside');
    const groups = groupsOf([10, 6, 8, 3]);
    assert.deepEqual(treeOf(otherLayout, groups), treeOf(layout, groups), 'built for Hermes or not, the same');
  }
});

test('used for days without opening the app, each day starts with nothing ticked and keeps its own ticks', () => {
  const { readTaps, withTaps } = feature('widgetTicks');
  const { shiftDay } = feature('dates');
  const last = '2026-12-29'; // the last of the four days the app wrote on the 26th
  setNow('2026-12-26', '14:00');
  const person = demoPerson(app, '2026-12-26', 3);
  const large = { widgetFamily: 'systemLarge', configuration: { habits: 'all', names: false } };
  let props = { day: last, last: true, taps: [], empty: 'x', groups: widgetData.habitGroups(person, last, null).map((g) => ({ ...g, habits: g.habits.map((h) => ({ ...h, icon: h.icon || '' })) })) };
  const { key, name } = props.groups.flatMap((g) => g.habits).find((h) => h.tap && !h.done && !h.key.includes(':'));
  const says = () => {
    const found = [];
    eachView(draw(layout, props, large), (v) => {
      if (v.props.target === key) found.push(v.props.modifiers.find((m) => m.$type === 'accessibilityLabel').label);
    });
    return found;
  };
  const days = [last, shiftDay(last, 1), shiftDay(last, 2)];
  for (const day of days) {
    setNow(day, '09:00');
    assert.deepEqual(says(), [`${name}, not done`], day);
    props = { ...props, ...press(layout, props, { ...large, target: key }) };
    assert.deepEqual(says(), [`${name}, done`], day);
  }
  const taps = readTaps([{ props }]);
  assert.deepEqual(taps.map((t) => [t.id, t.done, t.day, t.time]), days.map((day) => [key, true, day, '09:00']));
  const next = withTaps(person, taps);
  for (const day of days) assert.ok(next.completions[day].includes(key), day);
});

test('touching the widget: ticks, taking them back, habits in parts', () => {
  const widgetTicks = feature('widgetTicks');
  const today = '2026-12-26';
  setNow(today, '14:00');
  const person = demoPerson(app, today, 3);
  const widget = widgetOf('HabitsWidget');
  assert.deepEqual(widget.props.taps, []);
  const large = { widgetFamily: 'systemLarge', configuration: { habits: 'all', names: false } };
  const entryOf = (s, day) => ({
    props: {
      day,
      taps: [],
      empty: 'x',
      groups: widgetData.habitGroups(s, day, null).map((g) => ({ ...g, habits: g.habits.map((h) => ({ ...h, icon: h.icon || '' })) })),
    },
  });
  const canBeStored = (v) => {
    JSON.stringify(v, (k, x) => {
      assert.ok(x !== null && x !== undefined, 'iOS can store it: ' + k);
      return x;
    });
  };
  const tap = (e, key, hhmm, o = large) => {
    setNow(today, hhmm);
    const got = press(widget.layout, e.props, { ...o, target: key });
    assert.ok(got, 'a button for ' + key);
    canBeStored(got);
    return { props: { ...e.props, ...JSON.parse(JSON.stringify(got)) } };
  };
  const buttonsOf = (e, o = large) => {
    const out = [];
    eachView(draw(widget.layout, e.props, o), (v) => {
      if (v.props.target) out.push(v.props.target);
    });
    return out;
  };
  const before = entryOf(person, today);
  canBeStored(before);
  const habits = before.props.groups.flatMap((g) => g.habits);
  const tickable = habits.filter((d) => d.tap);
  const others = habits.filter((d) => !d.tap);
  assert.deepEqual(
    buttonsOf(before),
    tickable.map((d) => d.key),
    'a button for each one you can tick, none for the rest',
  );
  assert.ok(tickable.length > 3 && others.length > 0);
  const openHabit = tickable.find((d) => !d.done && !d.key.includes(':'));
  const doneHabit = tickable.find((d) => d.done && !d.key.includes(':'));
  assert.ok(openHabit && doneHabit);
  // one tick
  let entry = tap(before, openHabit.key, '14:05');
  assert.ok(entry.props.groups.flatMap((g) => g.habits).find((d) => d.key === openHabit.key).done);
  assert.equal(entry.props.taps.length, 1);
  const tomorrow = { props: entryOf(person, '2026-12-27').props };
  let taps = widgetTicks.readTaps([entry, tomorrow]);
  assert.deepEqual(
    taps.map((t) => [t.id, t.done, t.day, t.time]),
    [[openHabit.key, true, today, '14:05']],
  );
  setNow(today, '18:00');
  let after = { ...person, ...widgetTicks.withTaps(person, taps) };
  assert.ok(after.completions[today].includes(openHabit.key));
  assert.equal(after.tickedAt[today][openHabit.key], '14:05');
  const tickTimes = feature('tickTimes');
  assert.equal(
    tickTimes.withTickTimes(person, after, new Date()).tickedAt[today][openHabit.key],
    '14:05',
    'the time it happened, not the time the app was opened',
  );
  assert.deepEqual(widgetTicks.withTaps(after, taps), {}, 'read twice, nothing changes');
  assert.deepEqual(widgetTicks.readTaps([entry, tomorrow], taps[0].at), [], 'read once');
  // tick and take it back: only the last counts
  entry = tap(entry, openHabit.key, '14:06');
  assert.equal(entry.props.taps.length, 1);
  assert.deepEqual(widgetTicks.withTaps(person, widgetTicks.readTaps([entry])), {});
  // take back one from the app
  entry = tap(before, doneHabit.key, '14:10');
  const unticked = { ...person, ...widgetTicks.withTaps(person, widgetTicks.readTaps([entry])) };
  assert.ok(!unticked.completions[today].includes(doneHabit.key));
  assert.ok(person.completions[today].includes(doneHabit.key), 'the state before is left alone');
  // many, only core shown: the hidden ones stay
  let onlyCore = before;
  const coreOnly = { ...large, configuration: { habits: 'core', names: true } };
  for (const k of buttonsOf(before, coreOnly)) onlyCore = tap(onlyCore, k, '15:00', coreOnly);
  assert.equal(onlyCore.props.groups.flatMap((g) => g.habits).length, habits.length);
  // after midnight, on the entry of yesterday iOS may still show
  const yesterday = tap(entryOf(person, '2026-12-25'), openHabit.key, '00:01');
  assert.deepEqual(widgetTicks.readTaps([yesterday]).map((t) => [t.day, t.time]), [['2026-12-25', '23:59']]);
  // a habit in parts
  const skincare = { id: 'sk1', name: 'Skincare', emoji: '🧴', stat: 'discipline', parts: 'skincare' };
  const withSkincare = { ...person, habits: [...person.habits, skincare] };
  let parts = entryOf(withSkincare, today);
  parts = tap(parts, 'sk1:am', '14:20');
  let withMorning = { ...withSkincare, ...widgetTicks.withTaps(withSkincare, widgetTicks.readTaps([parts])) };
  assert.deepEqual(withMorning.parts[today].sk1, ['am']);
  assert.ok(!(withMorning.completions[today] || []).includes('sk1'));
  parts = tap(parts, 'sk1:pm', '14:21');
  withMorning = { ...withSkincare, ...widgetTicks.withTaps(withSkincare, widgetTicks.readTaps([parts])) };
  assert.ok(withMorning.completions[today].includes('sk1'));
  let again = entryOf(withMorning, today);
  assert.ok(
    again.props.groups
      .flatMap((g) => g.habits)
      .filter((d) => d.key.startsWith('sk1'))
      .every((d) => d.done && d.tap),
  );
  again = tap(again, 'sk1:am', '14:30');
  const withEvening = { ...withMorning, ...widgetTicks.withTaps(withMorning, widgetTicks.readTaps([again])) };
  assert.deepEqual(withEvening.parts[today].sk1, ['pm']);
  assert.ok(!withEvening.completions[today].includes('sk1'));
  // gone meanwhile, an old widget, nothing stored
  assert.deepEqual(widgetTicks.withTaps({ ...person, habits: [] }, taps), {});
  assert.deepEqual(widgetTicks.readTaps([{ props: { groups: [], empty: '' } }]), []);
  assert.deepEqual(widgetTicks.readTaps(undefined), []);
});
