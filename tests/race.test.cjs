/** Protects the race of the week with friends: who passed whom, said once, the line on a finished workout, and what the iPhone is told (never the name of the alter). */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { dates, feature } = app;
const rivals = feature('rivals');
const raceOrders = feature('raceOrders');
const board = feature('board');
const { shiftDay } = dates;
const today = '2026-12-25';
const monday = '2026-12-21';
setNow(today, '15:00');

const member = (id, sets, from = monday) => ({
  id,
  name: { x: 'Rui', y: 'Marta', z: 'Ana', me: 'Me' }[id],
  at: 1,
  scores: { lifts: {}, week: { from, days: 1, sets, kg: 0, by: [sets] }, weeks: [], records: null },
});
const group = (me, x, y, race) => ({
  code: 'ABCD2345',
  id: 'me',
  name: 'Me',
  members: [member('me', me), member('x', x), ...(y == null ? [] : [member('y', y)])],
  race,
});
test('who is ahead and who is behind', () => {
  let marks = rivals.raceMarks(group(20, 10, 30), today);
  assert.deepEqual(marks, { from: monday, ahead: ['x'], behind: ['y'] });
  const level = rivals.raceMarks(group(20, 20, 30, marks), today);
  assert.deepEqual(level.ahead, ['x'], 'level: still ahead');
  assert.deepEqual(rivals.passes(marks, level, group(20, 20, 30).members), { passed: [], passedBy: [] });
  let passedByX = rivals.raceMarks(group(20, 24, 30, level), today);
  assert.deepEqual(
    rivals.passes(level, passedByX, group(20, 24, 30).members).passedBy.map((x) => x.id),
    ['x'],
    'caught up first, then passed',
  );
  assert.deepEqual(rivals.raceMarks(group(0, 0, 0), today), { from: monday, ahead: [], behind: [] });
  assert.deepEqual(
    rivals.passes(marks, rivals.raceMarks(group(0, 5, 0, marks), '2026-12-28'), group(0, 5, 0).members),
    { passed: [], passedBy: [] },
    'a new week passes nobody',
  );
});

test('being passed is news, and said once', () => {
  let myBoard = { ...group(20, 24, 40), sent: '', news: null };
  myBoard = board.withMembers(myBoard, group(41, 24, 40).members, 's', today, 5);
  assert.equal(myBoard.news.text, 'You passed Rui and Marta this week');
  assert.ok(myBoard.news.good && myBoard.news.week);
  myBoard = board.withMembers({ ...myBoard, news: null }, group(41, 41, 40).members, 's', today, 6);
  assert.equal(myBoard.news, null);
  myBoard = board.withMembers(myBoard, group(41, 44, 40).members, 's', today, 7);
  assert.equal(myBoard.news.text, 'Rui passed you this week');
  assert.ok(!myBoard.news.good);
  const news = myBoard.news;
  myBoard = board.withMembers(myBoard, group(41, 46, 40).members, 's', today, 8);
  assert.equal(myBoard.news, news, 'said once');
  let party = raceOrders.raceParty(
    { ...board.withMembers({ ...group(20, 24, 40), sent: '', news: null }, group(30, 24, 40).members, 's', today, 5) },
    today,
  );
  assert.equal(party.title, 'You passed Rui');
  assert.equal(party.sub, '2nd of 3 this week. 10 sets behind Marta');
});

test('the line on a finished workout', () => {
  const workout = (n) => ({
    finished: true,
    exercises: [{ name: 'Bench press', sets: Array.from({ length: n }, () => ({ kg: 50, reps: 8, done: true })) }],
  });
  const scores = (n) => member('me', n).scores;
  assert.deepEqual(raceOrders.raceLine(group(20, 24, 40), scores(30), workout(10), today, today), {
    passed: true,
    text: 'You passed Rui. 2nd of 3 this week',
  });
  assert.deepEqual(raceOrders.raceLine(group(20, 24, 40), scores(22), workout(2), today, today), {
    passed: false,
    text: '3rd of 3 this week. 2 sets behind Rui',
  });
  assert.equal(raceOrders.raceLine(group(20, 0, 0), scores(30), workout(10), today, today), null, 'nobody else trained');
  assert.equal(raceOrders.raceLine(group(20, 24), scores(30), workout(10), '2026-12-18', today), null, 'an old workout');
  assert.equal(raceOrders.raceLine(null, scores(3), workout(1), today, today), null);
  assert.equal(
    raceOrders.raceLine(group(24, 24, 40), scores(24), workout(3), today, today).text,
    '2nd of 3 this week. 16 sets behind Marta',
  );
});

test('what the iPhone is told', () => {
  const demo = demoPerson(app, today, 1);
  const myScores = board.myScores(demo.training, today);
  const person = {
    ...demo,
    vacations: [{ from: shiftDay(today, 2), to: shiftDay(today, 4), why: 'holiday' }],
    reminders: { on: true, off: {}, times: {}, schedule: { bed: '23:30', wake: '07:30' } },
    board: { ...demo.board, sample: undefined },
  };
  const orders = raceOrders.raceOrders(person, myScores, today, 'https://s.example');
  assert.ok(
    orders.url === 'https://s.example/groups/DEM2AB34/scores' &&
      orders.mine === myScores.week.sets &&
      orders.from === monday &&
      orders.id === 'demo-me',
  );
  assert.deepEqual(orders.quiet, ['23:30', '08:00']);
  assert.deepEqual(orders.mute, ['2026-12-27', '2026-12-28', '2026-12-29']);
  assert.ok(orders.next.sets > 5 && orders.next.name);
  assert.deepEqual(JSON.parse(orders.body).scores, JSON.parse(JSON.stringify(myScores)));
  assert.ok(!JSON.stringify(orders).includes(demo.alterName), 'never the alter');
  for (const off of [
    { ...person, board: demo.board },
    { ...person, board: null },
    { ...person, reminders: { ...person.reminders, on: false } },
    { ...person, reminders: { ...person.reminders, off: { race: true } } },
    { ...person, board: { ...person.board, members: person.board.members.slice(0, 1) } },
  ])
    assert.equal(raceOrders.raceOrders(off, myScores, today, 'https://s.example'), null);
  assert.equal(raceOrders.raceOrders(person, myScores, today, ''), null);
});

test('the made-up group on every day of the week', () => {
  for (let i = 0; i < 7; i++) {
    const d = shiftDay('2026-12-21', i);
    setNow(d, '15:00');
    const person = demoPerson(app, d, 1);
    const table = board.weekTable(person.board, d);
    const mine = table.find((r) => r.me);
    const rui = table.find((r) => r.name === 'Rui');
    assert.equal(rui.score - mine.score, 7);
    assert.equal(person.board.news, null);
    const days = person.board.members.find((x) => x.name === 'Rui').scores.week.by;
    assert.ok(
      days.every((v, k) => !k || v >= days[k - 1]),
      days,
    );
  }
});
