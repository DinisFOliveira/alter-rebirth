/** Protects the leaderboard on the phone: what is sent (kilos and sets, nothing else), the tables, the strongest at each muscle, the news and the codes. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow, readSource } = require('./harness.cjs');

const app = createApp();
const { feature, store } = app;

const board = feature('board');
const strongest = feature('strongest');
const metals = feature('metals');
const race = feature('race');
const { EXERCISES } = feature('exercises');
const today = '2026-12-24'; // a Thursday: the week starts on the 21st
setNow(today);

const workout = (...ex) => ({
  finished: true,
  exercises: ex.map(([name, ...sets]) => ({ name, sets: sets.map(([kg, reps, x]) => ({ kg, reps, done: true, ...x })) })),
});
const sessions = {
  '2026-09-01': workout(['Squat', [200, 1]], ['Leg curl', [40, 10]]), // too far back: it doesn't count any more
  '2026-11-10': workout(['Bench press', [80, 5]], ['Squat', [100, 5]], ['Deadlift', [120, 5]], ['Pull-up', [null, 8]]),
  '2026-12-01': workout(['Bench press', [84, 5], [60, 30]], ['Squat', [110, 5]], ['My secret move', [50, 5]]),
  '2026-12-21': workout(
    ['Bench press', [88, 5], [100, 3, { type: 'warmup' }], [200, 5, { done: false }]],
    ['Deadlift', [126, 5]],
    ['Pull-up', [null, 10], [20, 20]],
    ['Plank', [null, 60]],
  ),
  '2026-12-24': workout(['Lat pulldown', [60, 10]]),
  '2026-12-23': { ...workout(['Bench press', [300, 5]]), finished: false },
};
const mine = board.myScores({ sessions }, today);
// tables
const member = (id, name, lifts, days = 0, sets = 0, rec = 0, from = '2026-12-21') => ({
  id,
  name,
  at: 1,
  scores: {
    lifts,
    week: { from, days, sets, kg: sets * 100 },
    records: {
      month: '2026-12',
      by: [...Array(23).fill(Math.floor(rec / 2)), rec],
      last: rec ? [['Squat', '2026-12-2' + (rec % 5), 100, 5, 95, 5]] : [],
    },
  },
});
const group = {
  code: 'ABCD2345',
  id: 'me',
  name: 'Ann',
  members: [
    member('me', 'Ann', { 'Bench press': [80, 5], Squat: [100, 5], 'Pull-up': [0, 8] }, 2, 30, 3),
    member('x', 'Bob', { 'Bench press': [100, 1], Squat: [90, 5], Deadlift: [1, 1] }, 2, 40, 0),
    member('y', 'Cat', { 'Bench press': [80, 5], 'Pull-up': [0, 12], 'Made up': [500, 1] }, 5, 90, 8, '2026-12-14'),
  ],
};
// ---- the body: different exercises, one measure
const oneRep = (k, r) => k * (1 + r / 30);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-9, x + ' ' + y);
// news
const withNew = (id, lifts, days, sets) => ({
  ...group,
  members: group.members.map((x) =>
    x.id === id
      ? {
          ...x,
          scores: {
            ...x.scores,
            lifts: { ...x.scores.lifts, ...lifts },
            week: { ...x.scores.week, ...(days ? { days, sets, from: '2026-12-21' } : {}) },
          },
        }
      : x,
  ),
});
test('what is sent: best sets, this week, the records of the month', () => {
  assert.deepStrictEqual(mine.lifts, {
    'Lat pulldown': [60, 10],
    'Bench press': [88, 5],
    Deadlift: [126, 5],
    'Pull-up': [20, 20],
    Squat: [110, 5],
  });
  assert.deepStrictEqual(mine.week, {
    from: '2026-12-21',
    days: 2,
    sets: 6,
    kg: Math.round(88 * 5 + 126 * 5 + 400 + 600),
    by: [5, 5, 5, 6],
  });
  // this month's records: the 1st (bench, squat) and the 21st (deadlift, and the pull-up with a belt; the 60 kg x 30 was worth more than the bench of that day), with what they beat
  assert.equal(mine.records.month, '2026-12');
  assert.equal(mine.records.by.length, 24);
  assert.deepStrictEqual([mine.records.by[0], mine.records.by[19], mine.records.by[20], mine.records.by[23]], [1, 1, 3, 3]);
  assert.deepStrictEqual(mine.records.last, [
    ['Pull-up', '2026-12-21', 20, 20, 0, 8],
    ['Deadlift', '2026-12-21', 126, 5, 120, 5],
    ['Bench press', '2026-12-01', 60, 30, 80, 5],
  ]);
  // the weeks before: 10 Nov is 6 weeks back, 1 Dec is 3
  assert.deepStrictEqual(mine.weeks, [0, 0, 4, 0, 0, 4, 0, 0]);
  assert.ok(!JSON.stringify(mine).includes('secret'));
  assert.deepStrictEqual(board.myScores({ sessions: {} }, today), {
    lifts: {},
    past: {},
    week: { from: '2026-12-21', days: 0, sets: 0, kg: 0, by: [0, 0, 0, 0] },
    weeks: Array(8).fill(0),
    records: { month: '2026-12', by: Array(24).fill(0), last: [] },
  });
  assert.deepStrictEqual(board.myScores(undefined, today).lifts, {});
});

test('many exercises: the latest 40', () => {
  const withWeights = Object.keys(EXERCISES).filter((n) => !EXERCISES[n].secs && EXERCISES[n].equip !== 'bodyweight');
  assert.ok(withWeights.length > 45);
  assert.equal(
    Object.keys(board.myScores({ sessions: { '2026-12-10': workout(...withWeights.map((n) => [n, [20, 10]])) } }, today).lifts).length,
    40,
  );
});

test('the week, the month and past winners', () => {
  assert.deepStrictEqual(
    board.weekTable(group, today).map((r) => [r.rank, r.name, r.value, r.sub, r.me]),
    [
      [1, 'Bob', '40 sets', '2 workouts · 4,000 kg', false],
      [2, 'Ann', '30 sets', '2 workouts · 3,000 kg', true],
      [3, 'Cat', '0 sets', 'Nothing yet', false],
    ],
  );
  assert.deepStrictEqual(
    board.monthTable(group, today).map((r) => [r.rank, r.name, r.value, r.sub]),
    [
      [1, 'Cat', '8 records', 'Last: Squat'],
      [2, 'Ann', '3 records', 'Last: Squat'],
      [3, 'Bob', '0 records', 'Nothing yet'],
    ],
  );
  assert.deepStrictEqual(
    board.monthTable(group, '2027-01-02').map((r) => r.score),
    [0, 0, 0],
  );
  assert.deepStrictEqual(board.latestRecords(group, '2027-01-02'), []);
  assert.deepStrictEqual(
    board.latestRecords(group, today).map((n) => [n.name, n.me, n.lift, n.set, n.was]),
    [
      ['Ann', true, 'Squat', '100 kg × 5', '95 kg × 5'],
      ['Cat', false, 'Squat', '100 kg × 5', '95 kg × 5'],
    ],
  );
  // past winners, also from a phone that hasn't been heard since its own week
  {
    const p = {
      ...group,
      members: group.members.map((x, i) => ({
        ...x,
        scores: {
          ...x.scores,
          weeks: [
            [10, 20, 0, 0, 0, 0, 30, 30],
            [10, 5, 0, 0, 0, 0, 40, 30],
            [1, 2, 3, 4, 5, 6, 7, 8],
          ][i],
        },
      })),
    };
    assert.deepStrictEqual(
      board.pastWeeks(p, today).map((w) => [w.from, w.sets, w.ids.join()]),
      [
        ['2026-10-26', 10, 'me,x'],
        ['2026-11-02', 20, 'me'],
        ['2026-11-09', 4, 'y'],
        ['2026-11-16', 5, 'y'],
        ['2026-11-23', 6, 'y'],
        ['2026-11-30', 7, 'y'],
        ['2026-12-07', 40, 'x'],
        ['2026-12-14', 90, 'y'],
      ],
    );
  }
  assert.deepStrictEqual(board.sharedLifts(group, 'midChest'), ['Bench press']);
  assert.deepStrictEqual(board.sharedLifts(group, 'lats'), ['Pull-up']);
  assert.deepStrictEqual(board.sharedLifts(group, 'triceps'), []);
});

test('points: different exercises, one measure', () => {
  for (const [n, i] of Object.entries(EXERCISES)) {
    const got = strongest.placesOf(n).length > 0;
    if (i.equip !== 'bodyweight') assert.ok(got, n + ' has no points');
    if (i.secs) assert.ok(!got, n);
    if (got) {
      const v = strongest.pointsFor(n, i.equip === 'bodyweight' ? 10 : 50);
      assert.ok(v > 10 && v < 450, n + ' ' + v);
    }
  }
  for (const p of strongest.PLACES) assert.ok(Object.keys(EXERCISES).filter((n) => strongest.placesOf(n).includes(p)).length >= 3, p);
  near(strongest.pointsFor('Bench press', 100), 100);
  near(strongest.pointsFor('Leg press', 236), 100);
  near(strongest.pointsFor('Romanian deadlift', 127), 100);
  near(strongest.pointsFor('Pull-up', 12), 100);
  assert.equal(strongest.capped('Push-up', 40), 20);
  assert.equal(strongest.capped('Pull-up', 40, 20), 40);
  assert.equal(strongest.capped('Squat', 140), 140);
  // kilos on a belt: +20 kg x 6 is as hard as some 16 pull-ups, and more kilos or more reps are always worth more
  near(strongest.worth('Pull-up', [0, 8]), 8);
  near(strongest.worth('Pull-up', [20, 6]), 30 * ((90 * 1.2) / 70 - 1));
  for (let k = 2.5; k < 60; k += 2.5)
    assert.ok(
      strongest.worth('Dips', [k, 5]) > strongest.worth('Dips', [k - 2.5, 5]) &&
        strongest.worth('Dips', [k, 6]) > strongest.worth('Dips', [k, 5]),
    );
  assert.ok(strongest.worth('Pull-up', [5, 8]) > 8);
  assert.equal(strongest.setText('Pull-up', 20, 6), '+20 kg × 6');
  assert.equal(strongest.setText('Pull-up', 0, 1), '1 rep');
  assert.equal(strongest.setText('Squat', 62.5, 6), '62.5 kg × 6');
  // the same kilos cost more on a Romanian deadlift than on a leg press
  assert.ok(strongest.pointsFor('Romanian deadlift', 100) > 1.8 * strongest.pointsFor('Leg press', 100));
});

test('your best exercise decides, and doing more never takes points away', () => {
  near(strongest.pointsIn({ 'Bench press': 90 }, 'midChest').points, 90);
  near(strongest.pointsIn({ 'Bench press': 90, 'Machine chest press': 101 }, 'midChest').points, (100 + 90 + 90) / 2.8);
  near(strongest.pointsIn({ 'Bench press': 100, 'Machine chest press': 101 }, 'midChest').points, 290 / 2.8);
  near(strongest.pointsIn({ 'Bench press': 90, 'Dumbbell fly': 10 }, 'midChest').points, 90);
  {
    const x = strongest.pointsIn(
      { 'Bench press': 90, 'Dumbbell bench press': 36, 'Decline bench press': 94.5, 'Smith machine bench press': 92.7 },
      'midChest',
    );
    assert.equal(x.from.length, 3);
    near(x.points, (90 * 3) / 2.8);
  }
  // where it only helps it says less, also next to an exercise for the muscle itself
  near(strongest.pointsIn({ 'Leg press': 236 }, 'glutes').points, 70);
  near(strongest.pointsIn({ 'Leg press': 236, 'Hip thrust': 73 }, 'glutes').points, 70);
  near(strongest.pointsIn({ 'Leg press': 236, 'Hip thrust': 146 }, 'glutes').points, 100);
  assert.equal(strongest.pointsIn({ 'Leg press': 236 }, 'midChest'), null);
  assert.equal(strongest.pointsIn({ 'My secret move': 50, Plank: 60 }, 'abs'), null);
  // doing more, or lifting more, never takes points away
  {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const L = Object.keys(EXERCISES).filter((n) => strongest.placesOf(n).length);
    for (let k = 0; k < 4000; k++) {
      const best = {};
      for (let q = 0; q < 1 + rnd() * 7; q++) {
        const n = L[Math.floor(rnd() * L.length)];
        best[n] = strongest.worth(
          n,
          EXERCISES[n].equip === 'bodyweight' ? [0, 1 + Math.floor(rnd() * 19)] : [5 + rnd() * 150, 1 + Math.floor(rnd() * 12)],
        );
      }
      const n = L[Math.floor(rnd() * L.length)];
      const more = { ...best, [n]: (best[n] || 0) + rnd() * 40 };
      for (const p of strongest.PLACES) {
        const x = strongest.pointsIn(best, p)?.points || 0;
        const y = strongest.pointsIn(more, p)?.points || 0;
        assert.ok(y >= x - 1e-9, p + ' ' + n + ' ' + x + ' ' + y);
      }
    }
  }
});

test('who is the strongest at each muscle, and what it takes to pass them', () => {
  {
    const body = board.bodyOf(group);
    assert.deepStrictEqual(
      body.midChest.map((r) => [r.rank, r.name, r.value, r.sub]),
      [
        [1, 'Bob', '103', '100 kg × 1 · Bench press'],
        [2, 'Ann', '93', '80 kg × 5 · Bench press'],
        [2, 'Cat', '93', '80 kg × 5 · Bench press'],
      ],
    );
    assert.deepStrictEqual(
      body.lats.map((r) => [r.rank, r.name, r.value]),
      [
        [1, 'Cat', '100'],
        [2, 'Ann', '90'],
      ],
    );
    assert.deepStrictEqual(
      body.quads.map((r) => [r.name, r.value]),
      [
        ['Ann', '85'],
        ['Bob', '77'],
      ],
    );
    assert.deepStrictEqual(board.standing(body.lats, 'body'), { place: '2nd', text: '10 points behind Cat' });
    const held = board.heldTable(group, body);
    assert.equal(held.reduce((n, r) => n + r.score, 0) >= strongest.PLACES.filter((p) => body[p].length).length, true);
    assert.equal(board.planFor(body.midChest, 'midChest'), 'Bench press 90 kg × 5 takes it.');
    assert.equal(board.planFor(body.lats, 'lats'), 'Pull-up 13 reps takes it.');
    assert.equal(board.planFor(body.quads, 'quads'), null);
    assert.equal(board.planFor(body.calves, 'calves'), 'Free for the first one who trains it.');
    const none = board.bodyOf({ ...group, members: [member('me', 'Ann', {}), group.members[1]] });
    assert.equal(board.planFor(none.midChest, 'midChest'), 'Train it to get in. Bob has 103 points.');
    assert.equal(board.standing(none.midChest, 'body').text, 'Not yours yet');
  }
  // the set it asks for does take it, and one step less doesn't
  for (const p of strongest.PLACES)
    for (const [n, i] of Object.entries(EXERCISES))
      if (strongest.placesOf(n).includes(p) && i.equip !== 'bodyweight') {
        const kg = Math.max(i.step, 20);
        const best = { [n]: oneRep(kg, 9) };
        const mine = Math.floor(strongest.pointsIn(best, p).points);
        const s = strongest.toBeat({ [n]: [kg, 9] }, best, p, mine + 6);
        if (!s) continue;
        const pts = (k) => Math.floor(strongest.pointsIn({ [n]: oneRep(k, 9) }, p).points + 1e-6);
        assert.ok(pts(s.kg) > mine + 6, n);
        assert.ok(s.kg - i.step <= kg || pts(s.kg - i.step) <= mine + 6, n);
      }
  assert.equal(strongest.toBeat({ 'Pull-up': [0, 8] }, { 'Pull-up': 8 }, 'lats', 500), null);
  assert.equal(strongest.toBeat({ 'Bench press': [60, 5] }, { 'Bench press': 70 }, 'midChest', 400), null);
  // with two exercises, the one that has to grow the least
  {
    const s = strongest.toBeat(
      { 'Bench press': [80, 5], 'Machine chest press': [80, 5] },
      { 'Bench press': oneRep(80, 5), 'Machine chest press': oneRep(80, 5) },
      'midChest',
      95,
    );
    assert.equal(s.lift, 'Bench press');
  }
  assert.deepStrictEqual(
    board.liftTable(group, 'Bench press').map((r) => [r.rank, r.name, r.value, r.sub]),
    [
      [1, 'Bob', '103 kg', '100 kg × 1'],
      [2, 'Ann', '93 kg', '80 kg × 5'],
      [2, 'Cat', '93 kg', '80 kg × 5'],
    ],
  );
  assert.deepStrictEqual(
    board.liftTable(group, 'Pull-up').map((r) => [r.name, r.value]),
    [
      ['Cat', '12 reps'],
      ['Ann', '8 reps'],
    ],
  );
});

test('the news', () => {
  assert.equal(board.newsBetween(group, group, today), null);
  assert.deepStrictEqual(board.newsBetween(group, withNew('me', { 'Bench press': [95, 5] }), today), {
    text: 'You took mid & lower chest from Bob',
    good: true,
  });
  assert.deepStrictEqual(board.newsBetween(group, withNew('me', {}, 3, 50), today), {
    text: 'You passed Bob this week',
    good: true,
    week: true,
  });
  assert.deepStrictEqual(board.newsBetween(group, withNew('x', { Squat: [120, 5] }), today), {
    text: 'Bob took quads from you',
    good: false,
  });
  assert.equal(board.newsBetween(group, withNew('y', { 'Bench press': [81, 5] }), today), null);
  assert.equal(board.newsBetween(group, withNew('me', { 'Dumbbell fly': [5, 10] }), today), null); // not first, or a light one: no news
  assert.equal(board.newsBetween({ ...group, members: [group.members[0]] }, group, today), null); // someone stronger joined
  const strong = withNew('me', { 'Bench press': [82, 5] });
  assert.equal(board.newsBetween(strong, { ...strong, members: strong.members.filter((p) => p.id !== 'x') }, today), null); // Bob left the group: nothing was taken from him
  const later = board.withMembers(group, withNew('me', { 'Bench press': [95, 5] }).members, 'sent', today, 9);
  assert.equal(later.news.good, true);
  assert.equal(board.boardLine(later, today), 'You took mid & lower chest from Bob');
  assert.equal(board.withMembers(later, later.members, 's', today, 10).news.text, later.news.text);
  assert.equal(board.boardLine(group, today), '2nd of 3 this week');
  assert.equal(board.boardLine({ ...group, members: group.members.slice(0, 1) }, today), 'Send the code to a friend');
  assert.equal(board.boardLine(group, '2027-01-04'), 'Nobody trained this week yet');
  assert.equal(board.boardLine({ ...group, members: [member('me', 'Ann', {}), group.members[1]] }, today), 'Bob leads this week');
  assert.deepStrictEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 111].map(board.ordinal), [
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '12th',
    '13th',
    '21st',
    '22nd',
    '111th',
  ]);
  // someone's answer missing parts breaks nothing
  const odd = { ...group, members: [...group.members, { id: 'z', name: 'Zé', at: 1, scores: {} }, { id: 'q', name: 'Q', at: 1 }] };
  board.weekTable(odd, today);
  board.monthTable(odd, today);
  board.latestRecords(odd, today);
  board.pastWeeks(odd, today);
  board.sharedLifts(odd, 'midChest');
  board.nextMuscle(board.bodyOf(odd));
  board.heldTable(odd, board.bodyOf(odd));
  board.boardLine(odd, today);
  board.newsBetween(group, odd, today);
});

test('the body opens with muscles nobody trained yet', () => {
  const drawn = createApp({ mocks: { react: { useState: (first) => [first, () => {}] } } });
  const show = (members) => {
    const some = { ...group, members };
    const page = drawn.feature('BoardBody').default({ board: some, look: race.looks(some), today, table: () => null });
    const labels = [];
    const walk = (el) => {
      if (!el?.props) return;
      if (typeof el.props.accessibilityLabel === 'string') labels.push(el.props.accessibilityLabel);
      [el.props.children].flat(Infinity).forEach(walk);
    };
    walk(page);
    return labels.join('; ');
  };
  const only = (id, name, lifts) => member(id, name, lifts, 1, 5);
  assert.match(show([only('me', 'Ann', { 'Bench press': [80, 5] }), only('x', 'Bob', { 'Bench press': [90, 5] })]), /chest: Bob.*Quads: nobody/i);
  assert.match(show([only('me', 'Ann', { Squat: [80, 5] }), only('x', 'Bob', { Squat: [80, 5] })]), /Quads: Ann and Bob/);
  assert.match(show([only('me', 'Ann', {}), only('x', 'Bob', {})]), /Quads: nobody/);
});

test('codes, invitations and the group shown before you join one', () => {
  for (const t of ['ABCD2345', 'abcd-2345', ' abcd 2345 ', board.invitation('ABCD2345'), 'code: ABCD-2345.'])
    assert.equal(board.readCode(t), 'ABCD2345', t);
  for (const t of ['', 'ABCD234', 'ABCD23456', 'OI01-2345', null, 'Train with me']) assert.equal(board.readCode(t), null, String(t));
  assert.equal(board.codeText('ABCD2345'), 'ABCD-2345');
  // the sample group
  assert.equal(store.makeDefaultState().board, null, 'no group until you make or join one');
  // how they got there
  assert.deepStrictEqual(mine.past['Bench press'].slice(-7), [93.3, 93.3, 93.3, 98, 98, 98, 102.7]);
  assert.equal(mine.past['Bench press'].length, 12);
  assert.equal(mine.past['Bench press'][0], null);
  assert.deepStrictEqual(mine.past.Squat, [...Array(7).fill(206.7), 116.7, ...Array(4).fill(128.3)]); // the old best runs out
});

test('a record on an exercise that only a newer version of the app has breaks nothing', () => {
  const newer = member('x', 'Bob', { 'Brand new lift': [50, 5] }, 1, 5, 2);
  newer.scores.records.last = [
    ['Brand new lift', '2026-12-22', 50, 5, 45, 5],
    ['Squat', '2026-12-21', 100, 5, 95, 5],
  ];
  const some = { ...group, members: [group.members[0], newer] };
  assert.deepStrictEqual(
    board.latestRecords(some, today).filter((n) => !n.me).map((n) => n.lift),
    ['Squat'],
  );
  assert.equal(board.monthTable(some, today).length, 2);
  board.bodyOf(some);
});

test('how far to the next place', () => {
  assert.deepStrictEqual(board.standing(board.weekTable(group, today), 'week'), { place: '2nd', text: '10 sets behind Bob' });
  assert.deepStrictEqual(board.standing(board.liftTable(group, 'Bench press'), 'lifts'), { place: '2nd', text: '10 kg behind Bob' });
  assert.deepStrictEqual(board.standing(board.monthTable(group, today), 'month'), { place: '2nd', text: '5 records behind Cat' });
  assert.deepStrictEqual(board.standing(board.liftTable(group, 'Pull-up'), 'lifts'), { place: '2nd', text: '4 reps behind Cat' });
  assert.equal(board.standing(board.liftTable(group, 'Deadlift'), 'lifts').place, null);
  assert.equal(board.standing(board.weekTable({ ...group, id: 'x' }, today), 'week').text, '10 sets ahead of Ann');
  assert.equal(
    board.standing(board.weekTable({ ...group, id: 'x', members: [group.members[1]] }, today), 'week').text,
    'Nobody else is here yet',
  );
  {
    const tie = { ...group, members: [member('me', 'Ann', {}, 1, 20), member('x', 'Bob', {}, 1, 20)] };
    assert.deepStrictEqual(board.standing(board.weekTable(tie, today), 'week'), { place: '1st', text: 'Level with Bob' });
  }
  // a converted line ends where the table says
  {
    const d = { ...group, members: [{ ...member('me', 'Ann', { 'Dumbbell bench press': [30, 10] }) }, group.members[1]] };
    d.members[0].scores.past = { 'Dumbbell bench press': [null, ...Array(10).fill(38), 40] };
    const l = race.raceOf(d, 'body', 'midChest', today).lines.find((x) => x.me).points;
    assert.equal(l.length, 11);
    assert.ok(Math.abs(l[0][1] - 95) < 1e-9 && Math.abs(l[10][1] - 100) < 1e-9);
  }
});

test('the race: lines, colours and names that fit', () => {
  const box = { width: 310, height: 236, top: 34, bottom: 16, side: 48, gap: 31 };
  for (const [view, lift] of [
    ['week'],
    ['month'],
    ['body', 'midChest'],
    ['body', 'lats'],
    ['lifts', 'Bench press'],
    ['lifts', 'Pull-up'],
  ]) {
    const { rows, lines } = race.raceOf(group, view, lift, today);
    assert.equal(rows.length, ['lifts', 'body'].includes(view) ? rows.length : 3);
    const L = race.layRace(lines, box);
    assert.equal(L.runs.length, lines.length);
    assert.ok(L.runs[0].lead);
    L.runs.forEach((r, i) => {
      const y = r.ys[r.ys.length - 1];
      if (i) assert.ok(y - L.runs[i - 1].ys[L.runs[i - 1].ys.length - 1] >= 31 - 1e-6, 'apart');
      assert.ok(y <= 236 - 16 + 1e-6 && y >= 0);
      assert.ok(!/NaN|Infinity/.test(r.path + r.thread));
      assert.ok(r.xs.every((x, k) => !k || x >= r.xs[k - 1]));
      assert.ok(r.xs.every((x) => x >= 8 && x <= 310));
    });
  }
  // the week ends today, on Thursday
  {
    const L = race.layRace(race.raceOf(group, 'week', null, today).lines, box);
    assert.ok(Math.abs(L.now - (8 + (4 / 7) * (310 - 56))) < 1e-6);
  }
  // nobody yet; someone new to a lift starts later; a phone that hasn't sent this week
  assert.deepStrictEqual(
    race.raceOf({ ...group, members: group.members.map((x) => ({ ...x, scores: { ...x.scores, week: null } })) }, 'week', null, today)
      .lines,
    [],
  );
  {
    const b2 = {
      ...group,
      members: [
        { ...group.members[0], scores: { ...group.members[0].scores, past: { 'Bench press': [null, null, ...Array(10).fill(70)] } } },
        {
          ...group.members[1],
          scores: {
            ...group.members[1].scores,
            week: { ...group.members[1].scores.week, from: '2026-12-07' },
            past: { 'Bench press': [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 103.3] },
          },
        },
      ],
    };
    const { lines } = race.raceOf(b2, 'lifts', 'Bench press', today);
    const mine = lines.find((l) => l.me).points;
    const his = lines.find((l) => !l.me).points;
    assert.ok(Math.abs(mine[0][0] - 2 / 11) < 1e-9);
    assert.equal(his.length, 12);
    assert.equal(his[0][1], 62);
    assert.ok(his.slice(-3).every((p) => p[1] >= 103));
  }
  // twelve people: the first five and you
  {
    const many = { ...group, members: Array.from({ length: 12 }, (_, i) => member(i === 11 ? 'me' : 'p' + i, 'P' + i, {}, 1, 100 - i)) };
    const { rows, lines } = race.raceOf(many, 'week', null, today);
    assert.equal(rows.length, 12);
    assert.deepStrictEqual(
      lines.map((l) => l.id),
      ['p0', 'p1', 'p2', 'p3', 'p4', 'me'],
    );
    const k = race.looks(many);
    assert.equal(new Set(Object.values(k).map((x) => x.short)).size > 1, true);
    assert.equal(k.me.color, '#F2F2F7');
    assert.equal(k.p9.color, k.p8.color);
  }
  assert.deepStrictEqual(
    Object.values(
      race.looks({
        id: '1',
        members: [
          { id: '1', name: 'Rita' },
          { id: '2', name: 'ron' },
          { id: '3', name: 'Zé' },
          { id: '4', name: '💪x' },
        ],
      }),
    ).map((x) => x.short),
    ['Ri', 'Ro', 'Z', '💪'],
  );
  assert.deepStrictEqual(race.spread([10, 12, 13, 200], 30, 220), [10, 40, 70, 200]);
  assert.deepStrictEqual(race.spread([200, 205, 210], 30, 220), [160, 190, 220]);
  assert.deepStrictEqual(race.ticksOf(0, 51), [0, 50]);
  assert.deepStrictEqual(race.ticksOf(5, 5), []);
  {
    const g = race.smooth([
      [0, 0],
      [1, 5],
      [2, 5],
      [3, 9],
    ]);
    for (let x = 0; x <= 3; x += 0.05) {
      assert.ok(g(x) >= -1e-9 && g(x) <= 9 + 1e-9);
    }
    assert.ok(Math.abs(g(1.5) - 5) < 1e-9);
  }
});

test('the name of the alter is private: nothing here may read it', () => {
  // the alter's name is private: nothing of the leaderboard may read it
  for (const n of ['board', 'boardApi', 'BoardRow', 'BoardSheet', 'BoardBody', 'strongest', 'race', 'RaceChart'])
    assert.ok(!/alterName/.test(readSource('src/features/' + n + '.js')), n);
});

test('Monday: everyone at zero, and the first to train passed nobody', () => {
  {
    const z = { ...group, members: [member('me', 'Ann', {}), member('x', 'Bob', {})] };
    assert.equal(board.newsBetween(z, { ...z, members: [z.members[0], member('x', 'Bob', {}, 1, 20)] }, today), null);
    assert.equal(board.newsBetween(z, { ...z, members: [member('me', 'Ann', {}, 1, 20), z.members[1]] }, today), null);
  }
});

// the metals start where the site's levels do (bench, men, kilos of 1RM: 49 70 96 127 160)

test('metals: where each one starts', () => {
  for (const [kg, name] of [
    [0, 'Iron'],
    [48.9, 'Iron'],
    [49, 'Bronze'],
    [70, 'Silver'],
    [95.9, 'Silver'],
    [96, 'Gold'],
    [127, 'Platinum'],
    [160, 'Diamond'],
    [400, 'Diamond'],
  ])
    assert.equal(metals.metalOf(strongest.pointsFor('Bench press', kg)).name, name, kg);
  const metalNames = new Set();
  for (let p = 0; p < 260; p++) metalNames.add(metals.metalOf(p).name);
  assert.equal(metalNames.size, 6);
  // every row of a muscle can be named, and only those
});

test('every row of a muscle says which exercise it came from', () => {
  const two = {
    id: 'me',
    members: [
      { id: 'me', name: 'Ann', at: 1, scores: { lifts: { 'Bench press': [80, 5], 'Pull-up': [20, 6] } } },
      { id: 'x', name: 'Bob', at: 1, scores: { lifts: { 'Pull-up': [0, 12], 'Not here': [50, 5] } } },
    ],
  };
  {
    const lats = board.muscleTable(two, 'lats');
    assert.deepStrictEqual(
      lats.map((r) => [r.name, r.sub]),
      [
        ['Ann', '+20 kg × 6 · Pull-up'],
        ['Bob', '12 reps · Pull-up'],
      ],
    );
    assert.ok(lats.every((r) => r.from.length && metals.metalOf(r.score).name));
    assert.ok(board.liftTable(two, 'Pull-up').every((r) => !r.from));
    assert.deepStrictEqual(
      board.liftTable(two, 'Pull-up').map((r) => [r.value, r.sub]),
      [
        ['16 reps', 'As hard as +20 kg × 6'],
        ['12 reps', 'In one set'],
      ],
    );
  }
});

test('the invitation has the app for each phone, and its code can be pasted whole', () => {
  const both = { iphone: 'https://an.example/iphone', android: 'https://an.example/app.apk' };
  assert.equal(
    board.invitation('ABCD2345', both),
    'Train with me in Alter Rebirth.\n\n1. Get the app\niPhone: https://an.example/iphone\nAndroid: https://an.example/app.apk\n\n2. In Train, tap Compete with friends and join with the code ABCD-2345'
  );
  assert.equal(board.readCode(board.invitation('ABCD2345', both)), 'ABCD2345');
  // From an iPhone without a link of its own, a link for Android alone would only confuse.
  assert.ok(!/https/.test(board.invitation('ABCD2345', { iphone: '', android: both.android })));
  const fromAndroid = board.invitation('ABCD2345', { iphone: '', android: both.android, needsLink: true });
  assert.ok(fromAndroid.includes('Android: https') && !fromAndroid.includes('iPhone'));
});
