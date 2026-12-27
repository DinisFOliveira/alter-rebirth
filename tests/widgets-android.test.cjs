/** Protects the habits widget on Android: every habit shows, a touch ticks it with the app closed, and the app takes it in once. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, hasFile, inRoot, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
if (!hasFile('src/widgets/HabitsWidget.android.tsx')) return void test.skip('no Android widget on this branch');
const { draw, eachView, press, widgetOf, wordsOf } = require('./widget-engine.cjs');
const app = createApp();
const { habitDays } = app.feature('widgetData');
const { readTaps, tapsTimeline, withTaps } = app.feature('widgetTicks');
const { pictures, STEPS } = require(inRoot('plugins/android-widget.js'));

const layout = widgetOf('HabitsWidget', 'hermes', 'android').layout;
const today = () => app.feature('dates').dayKey(new Date());
const daysOf = (count, done = () => false) => [
  { day: today(), habits: Array.from({ length: count }, (_, i) => ({ key: `h${i}`, name: `Habit ${i}`, tap: i % 5 !== 4, icon: i % 3 ? `file:///${i}.png` : '', emoji: '⭐', done: done(i), progress: (i % 4) / 4 })) },
];
const tree = (props) => draw(layout, props, {}, 'android');
const views = (t, type) => {
  const all = [];
  eachView(t, (v) => v.type === type && all.push(v.props));
  return all;
};
const rings = (t) => views(t, 'ImageView').filter((p) => /^habit_(done|part)/.test(p.source.uri));
const sizeOf = (p, type = 'size') => p.modifiers.find((m) => m.$type === type);

test('every habit shows, in order, whatever the size of the widget', () => {
  for (const [width, height] of [[110, 56], [180, 110], [250, 120], [320, 180], [360, 400], [700, 300]])
    for (const count of [1, 2, 5, 9, 14, 23, 40, 70]) {
      const t = tree({ days: daysOf(count), size: { width, height } });
      const what = `${count} in ${width} x ${height}`;
      assert.deepEqual(rings(t).map((p) => p.contentDescription), Array.from({ length: count }, (_, i) => `Habit ${i}, not done`), what);
      const rows = views(t, 'RowView');
      const lazy = views(t, 'LazyColumnView').length === 1;
      for (const row of rows) assert.ok([row.children].flat().length <= 10, `Android draws ten in a row: ${what}`);
      if (!lazy) assert.ok(rows.length <= 10, `and ten rows: ${what}`);
      const { width: w } = sizeOf(rows[0], 'width');
      const h = rows.reduce((all, row) => all + sizeOf(row, 'height').height, 0);
      assert.ok(w <= width - 20 && (lazy || h <= height - 20), `it fits: ${what}, ${w} x ${h}`);
      for (const p of rings(t)) assert.ok(sizeOf(p).width >= 36, `big enough for a finger: ${what}`);
    }
});

test('its pictures are the ones the plugin makes', () => {
  const made = pictures();
  const t = tree({ days: daysOf(30, (i) => i % 2 === 0) });
  for (const { source } of views(t, 'ImageView')) if (!source.uri.startsWith('file:')) assert.ok(made[source.uri], source.uri);
  assert.ok(made[`habit_part_${STEPS}`] && made.habit_part_0);
  for (const xml of Object.values(made)) assert.ok(xml.startsWith('<?xml') && !xml.includes('NaN'));
});

test('a touch ticks it, another takes the tick back, and what the app does alone only opens it', () => {
  let props = { days: daysOf(5), size: { width: 320, height: 180 } };
  props = { ...props, ...press(layout, props, { target: 'h1' }, 'android') };
  assert.equal(props.days[0].habits[1].done, true);
  assert.deepEqual(props.taps.map(({ key, done, day }) => [key, done, day]), [['h1', true, today()]]);
  props = { ...props, ...press(layout, props, { target: 'h0' }, 'android') };
  props = { ...props, ...press(layout, props, { target: 'h1' }, 'android') };
  assert.deepEqual(props.taps.map(({ key, done }) => [key, done]), [['h0', true], ['h1', false]]);
  assert.equal(press(layout, props, { target: 'h4' }, 'android'), undefined);
  const links = [];
  eachView(tree(props), (v) => (v.props.modifiers || []).forEach((m) => m.$type === 'openURL' && links.push(m.url)));
  assert.deepEqual(links, ['alterrebirth://widget/habits']);
});

test('after midnight it shows the new day, and days later still an unticked one', () => {
  const { shiftDay } = app.feature('dates');
  const day = (n, done) => ({ day: shiftDay(today(), n), habits: daysOf(3, () => done)[0].habits });
  assert.deepEqual(rings(tree({ days: [day(-1, true), day(0, false), day(1, false)] })).map((p) => p.source.uri.startsWith('habit_done')), [false, false, false]);
  const late = { days: [day(-9, true), day(-6, false)] };
  assert.equal(rings(tree(late)).length, 3);
  const after = press(layout, late, { target: 'h0' }, 'android');
  assert.deepEqual([after.days.map((d) => d.day), after.taps[0].day], [[today()], today()]);
});

test('used for days without opening the app, each day starts with nothing ticked', () => {
  const start = Date.now();
  try {
    const days = habitDays(demoPerson(app), today(), {});
    const { key } = days[3].habits.find((h) => h.tap && !h.done);
    let props = { days, size: { width: 320, height: 180 } };
    const left = () => rings(tree(props))[days[3].habits.findIndex((h) => h.key === key)].contentDescription;
    for (let n = 3; n < 7; n += 1) {
      setNow(start + n * 24 * 60 * 60 * 1000);
      assert.match(left(), /, not done$/, `day ${n + 1}`);
      props = { ...props, ...press(layout, props, { target: key }, 'android') };
      assert.match(left(), /, done$/, `touched on day ${n + 1}`);
    }
    assert.deepEqual(readTaps(tapsTimeline(props)).map((t) => t.done), [true, true, true, true]);
  } finally {
    setNow(start);
  }
});

test('without habits, and before the app was ever opened, it says what to do', () => {
  assert.deepEqual(wordsOf(tree({})), ['Open Alter Rebirth to see your habits here.']);
  assert.deepEqual(wordsOf(tree({ days: [{ day: today(), habits: [] }], empty: 'No habits yet. Tap to add some.' })), ['No habits yet. Tap to add some.']);
});

test('ticks made there reach the app once, in their day', () => {
  const state = demoPerson(app);
  const days = habitDays(state, today(), {});
  assert.equal(days.length, 4);
  const open = days[0].habits.find((h) => h.tap && !h.done && !h.key.includes(':'));
  const props = { days, ...press(layout, { days }, { target: open.key }, 'android') };
  const taps = readTaps(tapsTimeline(JSON.parse(JSON.stringify(props))));
  assert.equal(taps.length, 1);
  const next = { ...state, ...withTaps(state, taps) };
  assert.ok(next.completions[today()].includes(open.key));
  assert.deepEqual(withTaps(next, taps), {});
  assert.deepEqual(readTaps(tapsTimeline(props), taps[0].at), []);
  assert.deepEqual(readTaps(tapsTimeline(null)), []);
});

test('the plugin finishes what expo-widgets made, in that order', async () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { expo } = JSON.parse(fs.readFileSync(inRoot('app.json'), 'utf8'));
  const own = expo.plugins.indexOf('./plugins/android-widget.js');
  const [, options] = expo.plugins.find((p) => p[0] === 'expo-widgets');
  assert.ok(own >= 0 && own < expo.plugins.findIndex((p) => p[0] === 'expo-widgets'));
  assert.deepEqual(options.widgets.filter((w) => w.android !== null).map((w) => w.name), ['HabitsWidget']);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alter-android-'));
  try {
    const { requirePackage } = require('./harness.cjs');
    const withWidgets = requirePackage('expo-widgets/app.plugin.js');
    const ours = require(inRoot('plugins/android-widget.js'));
    const made = (withWidgets.default || withWidgets)(ours({ name: 'x', slug: 'x', android: { package: 'com.a.b' }, ios: { bundleIdentifier: 'com.a.b' }, _internal: { projectRoot: root } }), options);
    await made.mods.android.dangerous({ ...made, modRequest: { projectRoot: root, platformProjectRoot: root, modName: 'dangerous', platform: 'android' }, modResults: {} });
    const read = (...file) => fs.readFileSync(path.join(root, 'app/src/main', ...file), 'utf8');
    assert.match(read('java/com/a/b/HabitsWidgetProvider.kt'), /^package com\.a\.b\n[\s\S]*HabitsWidgetHome\.drawAtMidnight/);
    assert.match(read('java/com/a/b/HabitsWidgetProvider.kt'), /NEW_DAY[\s\S]*touchNothing\(\)/);
    // The new day is drawn the way a touch is, by names expo-widgets keeps to itself: a new version could change them.
    const kotlin = (file) => fs.readFileSync(inRoot(file), 'utf8');
    const names = kotlin('modules/habits-widget/android/src/main/java/expo/modules/habitswidget/HabitsWidgetHome.kt').match(/"expo\.modules\.widgets\.[\w.]+"/g);
    const theirs = kotlin('node_modules/expo-widgets/android/src/main/java/expo/modules/widgets/WidgetInteractionAction.kt');
    assert.equal(names.length, 3);
    for (const name of names) assert.ok(theirs.includes(name), name);
    const info = read('res/xml/habits_widget_info.xml');
    assert.match(info, /previewImage="@drawable\/habit_preview"/);
    assert.match(info, /targetCellWidth="4"/);
    assert.ok(read('res/drawable/habit_part_7.xml').includes('trimPathEnd="0.35"'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
