/** Protects the made-up data of development: believable, about 75% consistent, nothing broken, and never mixed with yours or in a build. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource } = require('./harness.cjs');

const { problemsWith, stateFunctions } = require('./everything.cjs');
const fs = require('node:fs');
const { inRoot } = require('./harness.cjs');
const app = createApp();
const { dates, feature, store } = app;
const demo = feature('demo');
const progression = feature('progression');
const nutrition = feature('nutrition');
const insights = feature('insights');
const habitStats = feature('habitStats');
const life = feature('life');

test('14 made-up people, at different hours of different days', () => {
  const average = (l) => l.reduce((x, y) => x + y, 0) / l.length;
  const measured = [];
  const functions = stateFunctions(app);
  const SEEDS = 14;
  const times = ['2026-12-23T08:10', '2026-12-23T13:30', '2026-12-23T23:10', '2027-01-01T00:20', '2027-03-29T18:00'];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const now = setNow(...times[seed % times.length].split('T'));
    const today = dates.dayKey(now);
    const person = demo.demoState(store.migrate, 'x', now, seed * 7919);
    assert.equal(person.demo, 'x');
    assert.ok(!/NaN|undefined/.test(JSON.stringify(person)), 'NaN');
    const days = Array.from({ length: 134 }, (_, i) => dates.shiftDay(today, -i - 1)).filter(
      (d) => !person.vacations.some((v) => d >= v.from && d <= v.to),
    );
    const daily = person.habits.filter((h) => h.per !== 'week' && h.name !== 'Gym');
    const share = average(daily.map((h) => days.filter((d) => person.completions[d]?.includes(h.id)).length / days.length));
    const progress = progression.progression(person, today);
    const level = progression.levelInfo(progress.xp);
    // what agrees with what
    const idOf = (n) => person.habits.find((h) => h.name === n).id;
    for (const d of days) {
      const ticks = person.completions[d] || [];
      assert.equal(ticks.includes(idOf('Gym')), !!person.training.sessions[d], 'gym ' + d);
      assert.equal(ticks.includes(idOf('Weigh in')), person.body.weights[d] != null, 'weigh ' + d);
      assert.equal(ticks.includes(idOf('Log food')), !!person.nutrition.diary[d], 'food ' + d);
      assert.equal(
        ticks.includes(idOf('Protein')),
        !!person.body.food[d] && person.body.food[d].protein >= nutrition.foodTargets(person, d).protein,
        'protein ' + d + ' ' + JSON.stringify(person.body.food[d]) + nutrition.foodTargets(person, d).protein,
      );
      assert.equal(new Set(ticks).size, ticks.length);
    }
    // nothing from later today
    const minutes = now.getHours() * 60 + now.getMinutes();
    for (const x of person.nutrition.diary[today] || []) assert.ok(Number(x.at.slice(0, 2)) * 60 + Number(x.at.slice(3)) <= minutes + 1);
    for (const t of Object.values(person.tickedAt[today] || {})) assert.ok(Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) <= minutes + 1);
    assert.ok(!person.training.sessions[today]);
    for (const n of ['Read', 'Creatine']) assert.ok(!(person.completions[today] || []).includes(idOf(n)));
    // no old parties
    assert.deepEqual(habitStats.milestonesToCheer(person, today), [], 'habit party');
    assert.equal(insights.challengeToCheer(person, today), null);
    assert.equal(life.quitToCheer(person.quits, now.getTime()), null);
    assert.equal(person.reminders.on, false);
    const withRead = { ...person, completions: { ...person.completions, [today]: [...(person.completions[today] || []), idOf('Read')] } };
    assert.equal(habitStats.milestonesToCheer(withRead, today).length, 1, 'read party');
    const kcalShare = average(
      days
        .filter((d) => person.nutrition.diary[d] && person.completions[d]?.includes(idOf('Protein')))
        .map((d) => person.body.food[d].kcal / nutrition.foodTargets(person, d).kcal),
    );
    assert.deepEqual(problemsWith(functions, person, today), []);
    const reopened = store.migrate(JSON.parse(JSON.stringify(person)));
    assert.equal(reopened.demo, 'x');
    measured.push({
      share,
      level: level.level,
      kc: kcalShare,
      w: Object.values(person.body.weights).at(-1) - Object.values(person.body.weights)[0],
    });
  }
  const consistency = average(measured.map((x) => x.share));
  assert.ok(consistency > 0.72 && consistency < 0.78, 'consistency ' + consistency);
  for (const x of measured) {
    assert.ok(x.share > 0.66 && x.share < 0.84, 'share ' + x.share);
    assert.ok(x.level >= 3, 'level ' + x.level);
    assert.ok(x.kc > 0.88 && x.kc < 1.12, 'kcal ' + x.kc);
    assert.ok(x.w > 2);
  }
});

const disk = new Map();
let made = 0;
const AS = {
  getItem: async (k) => (disk.has(k) ? disk.get(k) : null),
  setItem: async (k, v) => {
    disk.set(k, v);
  },
  removeItem: async (k) => {
    disk.delete(k);
  },
};
/** saved.js as development (dev) or a build has it. */
const savedIn = (dev) =>
  createApp({
    dev,
    mocks: {
      '@react-native-async-storage/async-storage': { default: AS },
      './demo': dev
        ? { DEMO_VERSION: 1, demoState: (mig, stamp) => ({ habits: [], made: ++made, demo: stamp }) }
        : new Proxy(
            {},
            {
              ownKeys() {
                throw new Error('demo in a build');
              },
            },
          ),
    },
  }).feature('saved');
const KEY = 'alter-rebirth-state-v2';
const migrate = (s) => {
  if (!s.habits) throw 1;
  return s;
};
test('the other made-up person does nearly everything and has every alter', () => {
  for (const seed of [3, 8, 21, 40]) {
    const now = setNow('2026-12-27', '18:00');
    const today = dates.dayKey(now);
    const person = demo.demoState(store.migrate, 'x great', now, seed * 7919, demo.GREAT);
    assert.ok(!/NaN|undefined/.test(JSON.stringify(person)), 'NaN');
    assert.equal(person.bestStage, 9);
    assert.equal(person.seenStage, 9, 'no party for what is already there');
    assert.deepEqual(habitStats.milestonesToCheer(person, today), []);
    assert.equal(insights.challengeToCheer(person, today), null);
    const days = Array.from({ length: 134 }, (_, i) => dates.shiftDay(today, -i - 1)).filter((d) => !person.vacations.some((v) => d >= v.from && d <= v.to));
    const daily = person.habits.filter((h) => h.per !== 'week' && !['Gym', 'Read'].includes(h.name));
    const share = daily.reduce((n, h) => n + days.filter((d) => person.completions[d]?.includes(h.id)).length / days.length, 0) / daily.length;
    assert.ok(share > 0.94 && share < 1, 'share ' + share);
  }
});

test('made-up data and your own never mix', async () => {
  setNow('2026-12-23');
  const mine = JSON.stringify({ habits: [1], mine: true });
  disk.set(KEY, mine);
  disk.set(KEY + '-copy', mine);
  disk.set(KEY + '-copy-day', '2026-12-23');
  let saved = savedIn(true);
  let loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.from, 'demo');
  assert.equal(loaded.state.made, 1);
  await saved.save({ ...loaded.state, edit: 1 });
  assert.equal(disk.get(KEY), mine);
  loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.state.edit, 1, 'keeps what you did today');
  setNow('2026-12-24');
  loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.state.made, 2, 'new every day');
  assert.equal(await saved.copyDay(), null);
  await saved.save(loaded.state);
  assert.match(await saved.readSaved(), /made/);
  await saved.newDemo();
  loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.state.made, 3);
  // of someone who does nearly everything, and back: each time made up again
  assert.equal(saved.isGreatDemo(loaded.state), false);
  await saved.setGreatDemo(true);
  loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.state.made, 4);
  assert.equal(saved.isGreatDemo(loaded.state), true);
  await saved.setGreatDemo(false);
  loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.state.made, 5);
  await saved.save(loaded.state);
  // switched off: your own, and a late save of made-up data still goes to its own place
  await saved.setDemo(false);
  await saved.save(loaded.state);
  assert.equal(disk.get(KEY), mine);
  loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.from, 'saved');
  assert.ok(loaded.state.mine);
  await saved.save({ ...loaded.state, more: 1 });
  assert.match(disk.get(KEY), /more/);
  assert.equal(await saved.readSaved(), disk.get(KEY));
  assert.ok(await saved.copyDay());
  await saved.setDemo(true);
  loaded = await saved.loadSaved(migrate);
  assert.equal(loaded.state.made, 5);
  assert.match(disk.get(KEY), /more/);
  // a build
  const build = savedIn(false);
  loaded = await build.loadSaved(migrate);
  assert.ok(loaded.state.mine && loaded.from === 'saved');
  await build.save({ habits: [], demo: '1 x', from: 'a backup' });
  assert.match(disk.get(KEY), /a backup/);
});

test('nothing brings the made-up data into a build', () => {
  const source = (f) => readSource('src/features/' + f);
  assert.match(source('SettingsSheet.js'), /__DEV__ \? require\('\.\/DemoCard'\)/);
  for (const f of fs.readdirSync(inRoot('src/features')))
    if (/\.js$/.test(f) && /from '\.\/(demo|DemoCard)'/.test(source(f))) assert.fail(f + ' brings the made-up data into a build');
});
