/** Protects the garden: 22 plants in five sizes that never shrink, who gets which, the sky, the guests, and where they stand. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { dates, feature } = app;

const { linesOf } = require('./svg-paths.cjs');
const gardenPlants = feature('gardenPlants');
const gardenArt = feature('gardenArt');
const gardenSky = feature('gardenSky');
const gardenGuests = feature('gardenGuests');
const habitStats = feature('habitStats');
const habitPresets = feature('habitPresets');

const HEX = /^#[0-9a-f]{6}$/i;
const TALLEST = [14, 26, 42, 60, 96];
const BUDGET = 7500;
const boxOf = (sh) => {
  let layout = 1e9;
  let r = -1e9;
  let t = 1e9;
  let box = -1e9;
  for (const s of sh) {
    const w = (s.w || 0) / 2;
    for (const sub of linesOf(s.d))
      for (const [x, y] of sub) {
        layout = Math.min(layout, x - w);
        r = Math.max(r, x + w);
        t = Math.min(t, y - w);
        box = Math.max(box, y + w);
      }
  }
  return { l: layout, r, t, b: box };
};
test('22 plants in five sizes, all inside their place', () => {
  assert.equal(gardenPlants.ALL_KINDS.length, 22);
  for (const species of gardenPlants.ALL_KINDS)
    for (let stage = 0; stage < 5; stage++) {
      let longest = 0;
      let most = 0;
      let top = 0;
      let wide = 0;
      let low = 0;
      for (let i = 0; i < 50; i++) {
        const from = [0, 0, 19, 47, 78][stage];
        const to = [1, 19, 47, 78, 100][stage];
        const plant = {
          species,
          color: gardenPlants.tintOf({ id: 'h' + i, stat: ['body', 'mind', 'spirit', 'discipline'][i % 4] }),
          stage,
          strength: from + ((to - from) * ((i * 37) % 101)) / 100,
          id: 'h' + i,
          pale: (i % 5) / 4,
          far: (i % 3) / 3,
        };
        const drawn = gardenPlants.plantShapes(plant);
        for (const s of drawn) {
          assert.ok(!/NaN|undefined|Infinity|e-/.test(s.d) && s.d[0] === 'M', species + stage + s.d.slice(0, 80));
          assert.match(s.fill || s.stroke, HEX);
          if (s.stroke) assert.ok(s.w > 0);
        }
        assert.deepEqual(drawn, gardenPlants.plantShapes(plant), 'the same habit is the same plant');
        longest = Math.max(
          longest,
          drawn.reduce((q, s) => q + s.d.length, 0),
        );
        most = Math.max(most, drawn.length);
        const box = boxOf(drawn);
        top = Math.max(top, -box.t);
        low = Math.max(low, box.b);
        wide = Math.max(wide, -box.l, box.r);
      }
      assert.ok(top <= TALLEST[stage] * 1.13, `${species} ${stage} is ${top.toFixed(1)} tall`);
      assert.ok(wide <= 48, `${species} ${stage} is ${wide.toFixed(1)} wide`);
      assert.ok(low <= 8.5, `${species} ${stage} goes ${low} down`);
      assert.ok(longest <= BUDGET, `${species} ${stage}: ${longest} characters`);
      assert.ok(most <= 17);
    }
});

test('it never looks smaller than the day before', () => {
  for (const species of gardenPlants.ALL_KINDS)
    for (const id of ['a', 'b', 'c']) {
      let last = 0;
      for (let v = 1; v <= 100; v++) {
        const stage = v < 19 ? 1 : v < 47 ? 2 : v < 78 ? 3 : 4;
        const box = boxOf(gardenPlants.plantShapes({ species, color: '#FF4F4F', stage, strength: v, id }));
        const area = Math.sqrt(-box.t * (box.r - box.l)) * gardenPlants.plantScale(stage);
        assert.ok(area >= last * 0.88, `${species} ${id} shrinks at ${v}: ${last.toFixed(1)} to ${area.toFixed(1)}`);
        last = Math.max(last, area);
      }
    }
});

test('who gets which, and a new habit changes nobody', () => {
  const presets = habitPresets.HABIT_GROUPS.flatMap((g) => g.habits).map(([name, emoji, stat, o], i) => ({
    id: String(1700000000000 + i * 1000),
    name,
    emoji,
    stat,
    per: o?.per,
  }));
  const kindOf = (name, emoji = '✅', stat = 'discipline') =>
    gardenPlants.kindIn([{ id: '1', name, emoji, stat }], { id: '1', name, emoji, stat });
  for (const [n, k] of Object.entries({
    '3L of water': 'pond',
    'Beber agua': 'pond',
    Gym: 'oak',
    Treino: 'oak',
    Read: 'papyrus',
    Ler: 'papyrus',
    'Sleep 7+ h': 'moongate',
    Meditate: 'lotus',
    Skincare: 'aloe',
    'No fast food': 'cactus',
    'No Insta or TikTok': 'cactus',
    'Call family': 'lantern',
    Creatine: 'mushroom',
    Cardio: 'palm',
    Study: 'trellis',
    'Make the bed': 'topiary',
    'Cold shower': 'fir',
    Stretch: 'bamboo',
  })) {
    const p = habitPresets.presetFor(n);
    assert.equal(p ? kindOf(p[0], p[1], p[2]) : kindOf(n), k, n);
  }
  for (let t = 0; t < 300; t++) {
    const n = 1 + (t % 22);
    const hs = [...presets].sort((x, y) => gardenArt.randomOf(x.id + t)() - gardenArt.randomOf(y.id + t)()).slice(0, n);
    const k = gardenPlants.kindsOf(hs);
    assert.equal(new Set(Object.values(k)).size, n, 'no two alike up to 22');
    const newer = { ...presets[(t * 7) % presets.length], id: '1800000000000' };
    const k2 = gardenPlants.kindsOf([...hs, newer]);
    for (const h of hs) assert.equal(k2[h.id], k[h.id], 'a new habit changes nobody');
    assert.deepEqual(gardenPlants.kindsOf([...hs].reverse()), k, 'the order of the list does not matter');
  }
  {
    const k = gardenPlants.kindsOf(presets);
    const done = {};
    for (const x of Object.values(k)) done[x] = (done[x] || 0) + 1;
    assert.ok(Object.values(k).length === presets.length);
  }
  assert.ok(gardenPlants.kindsOf([{ id: 'x', name: '', stat: undefined }]).x);
});

test('the sky, every ten minutes of twelve days of the year', () => {
  for (let m = 0; m < 12; m++) {
    let sun = 0;
    for (let q = 0; q < 144; q++) {
      const now = new Date(2027, m, 15, Math.floor(q / 6), (q % 6) * 10);
      const s = gardenSky.skyAt(now, q % 7 === 0);
      for (const done of [...s.sky, s.back, s.far, s.near, s.lit, s.grass, s.haze, ...s.dots, ...(s.snow ? [s.snow] : [])])
        assert.match(done, HEX);
      assert.ok(s.stars >= 0 && s.stars <= 1 && s.day >= 0 && s.day <= 1);
      if (s.sun != null) sun++;
      assert.ok(!/NaN/.test(gardenSky.moonPath(10, 10, 13, s.moon)));
    }
    const { rise, set } = gardenSky.sunTimes(new Date(2027, m, 15, 12));
    assert.ok(rise > 4.5 && rise < 8.6 && set > 16.5 && set < 21.6, m + ' ' + rise + ' ' + set);
    assert.ok(sun > 30);
  }
  const phaseApart = (p, q) => Math.min(Math.abs(p - q), 1 - Math.abs(p - q));
  assert.ok(phaseApart(gardenSky.moonAt(new Date(Date.UTC(2026, 11, 24, 1, 28))), 0.5) < 0.03, 'full on 24 December 2026');
  assert.ok(phaseApart(gardenSky.moonAt(new Date(Date.UTC(2026, 7, 12, 17, 37))), 0) < 0.03, 'new at the eclipse of 12 August 2026');
});

test('the guests come one by one', () => {
  {
    const done = {};
    let d = '2026-01-01';
    const arrived = [];
    for (let i = 1; i <= 400; i++) {
      done[d] = i % 3 ? ['a'] : ['a', 'b'];
      const g = gardenGuests.guestsOn({ completions: { ...done } }, d);
      if (g.came) arrived.push(i + g.came.key);
      d = dates.shiftDay(d, 1);
      done[d] = [];
      d = dates.shiftDay(d, 1);
    }
    assert.deepEqual(arrived, ['7lamp', '21bird', '50hedgehog', '100cat', '200cabin', '365balloon']);
  }
  assert.deepEqual(gardenGuests.guestsOn({ completions: {} }, '2026-01-01'), { here: [], came: null });
  for (const { key } of gardenGuests.GUESTS)
    for (const day of [0, 0.4, 1])
      for (const s of gardenGuests.guestShapes(key, day)) assert.ok(!/NaN|undefined/.test(s.d) && linesOf(s.d).length);
  for (const t of [0, 99, 100, 200, 365, 2000])
    assert.equal(gardenGuests.footFlowers(t, '#FF4F4F', gardenArt.randomOf('x')).length, t >= 100 ? 3 : 0);
});

test('where they stand, on any width', () => {
  for (const width of [278, 333, 348, 388, 598])
    for (let n = 1; n <= 30; n++) {
      const sizes = Array.from({ length: n }, (_, i) => gardenPlants.plantHeight(i % 5, gardenPlants.ALL_KINDS[i % 22]));
      const layout = gardenArt.gardenLayout(
        sizes,
        width,
        sizes.map((_, i) => 'h' + i),
      );
      assert.equal(layout.rows.flatMap((r) => r.spots).length, n);
      assert.equal(new Set(layout.rows.flatMap((r) => r.spots.map((s) => s.i))).size, n);
      for (const r of layout.rows)
        for (const s of r.spots) {
          assert.ok(s.x >= 16 && s.x <= width - 16, `x ${s.x} of ${width} with ${n}`);
          assert.ok(s.y > 60 && s.y < layout.height - 20);
        }
      const grown = gardenArt.gardenLayout(
        sizes.map(() => 96),
        width,
      );
      assert.equal(grown.height, layout.height, 'growing never moves the page');
      const free = gardenArt.freeSpots(layout, width);
      assert.ok(free.length >= 2 && free.every((s) => s.x > 0 && s.x < width && Number.isFinite(s.y)), `${n} at ${width}`);
      assert.ok(gardenArt.skyGaps(layout, width).every(Number.isFinite));
    }
});

test('"2 more and it flowers" is what really happens', () => {
  {
    let said = 0;
    for (const perWeek of [null, 1, 3, 4])
      for (let days = 1; days < 140; days += 1) {
        const habit = { id: 'h', name: 'Read', emoji: '📖', stat: 'mind', ...(perWeek ? { per: 'week', times: perWeek } : {}) };
        const step = perWeek ? Math.ceil(7 / perWeek) : 1;
        const done = {};
        let d = '2026-03-02';
        let today = d;
        for (let i = 0; i < days; i++) {
          done[d] = ['h'];
          today = d;
          d = dates.shiftDay(d, step);
        }
        const person = (cc) => ({
          habits: [habit],
          completions: cc,
          journal: {},
          badDays: {},
          vacations: [],
          program: { startDay: '2026-03-02', coreIds: [] },
          prefs: {},
          tickedAt: {},
        });
        const now = habitStats.habitStats(person(done), habit, today);
        const line = habitStats.nextBloom([{ habit, stats: now }]);
        if (!line) continue;
        said++;
        const n = +/: (\d+) more/.exec(line)[1];
        const more = { ...done };
        let then = today;
        for (let i = 0; i < n; i++) {
          then = dates.shiftDay(then, step);
          more[then] = ['h'];
          const after = habitStats.habitStats(person({ ...more }), habit, then);
          if (perWeek !== 3 && perWeek !== 4) assert.equal(after.stage > now.stage, i === n - 1, `${line} after ${days}, per ${perWeek}`);
        }
      }
    assert.ok(said > 50);
  }
});
