/** Protects the Undo buttons: what you take back leaves things as they were. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');

const app = createApp();
const { dates, feature, store } = app;
const demo = feature('demo');

const now = setNow('2026-12-23', '13:30');
const today = dates.dayKey(now);
const person = demo.demoState(store.migrate, 'x', now, 7919);
const copy = (x) => JSON.parse(JSON.stringify(x));

test('a spend undone leaves a no-spend day as it was', () => {
  const s = app.storeWith(copy(person));
  const { daySummary } = feature('money');
  s.do.setNoSpend(today, true);
  const id = s.do.addSpend(today, 5, 'food');
  assert.equal(daySummary(s.state, today).noSpend, false, 'with a spend it is not one');
  s.do.deleteSpend(id);
  assert.equal(daySummary(s.state, today).noSpend, true);
});

test('done and taken back, nothing is different', () => {
  const goal = person.money.goals[0].id;
  const wish = person.money.wishes.find((w) => !w.done).id;
  const day = Object.keys(person.training.sessions).sort().at(-1);
  const { exercises } = person.training.sessions[day];
  const eaten = Object.keys(person.nutrition.diary).sort().at(-2);
  const habit = person.habits.find((h) => !person.pauses?.[h.id]).id;
  const both = {
    'money in a goal': (s) => [() => s.addToGoal(goal, 10), () => s.addToGoal(goal, -10)],
    'a wish bought': (s) => [() => s.resolveWish(wish, 'bought', today), () => s.reopenWish(wish)],
    'a wish skipped': (s) => [() => s.resolveWish(wish, 'skipped', today), () => s.reopenWish(wish)],
    'days filled in': (s) => [() => s.fillDays([today], 11), (undo) => undo()],
    'a habit off for a week': (s) => [() => s.pauseHabit(habit), () => s.resumeHabit(habit)],
    'a rough day': (s) => [() => s.setBadDay(today, true), () => s.setBadDay(today, false)],
    water: (s) => [() => s.addWater(today, 4000), () => s.addWater(today, -4000)],
    'the usual meal': (s) => [() => s.repeatDiary(person.nutrition.diary[eaten].map((e) => ({ day: eaten, id: e.id })), today, '13:00'), (ids) => s.deleteDiaryMany(today, ids)],
    'a set': (s) => [() => s.removeSet(day, 0, 1), () => s.putBackSet(day, 0, 1, exercises[0].sets[1])],
    'an exercise': (s) => [() => s.removeExercise(day, 1), () => s.putBackExercise(day, 1, exercises[1])],
    'a cut': (s) => [() => s.startCut(today), () => s.undoCut(today)],
    'a tip': (s) => [() => s.tickTip('skincare', 'x'), () => s.tickTip('skincare', 'x')],
  };
  // When it was ticked, and a day's protein to the gram, may change.
  const plain = ({ tickedAt, ...s }) => copy({ ...s, body: { ...s.body, food: Object.fromEntries(Object.entries(s.body.food).map(([d, f]) => [d, { ...f, protein: Math.round(f.protein) }])) } });
  for (const [name, make] of Object.entries(both)) {
    const s = app.storeWith(copy(person));
    const before = plain(s.state);
    const [act, undo] = make(s.do);
    const said = act();
    assert.notDeepEqual(plain(s.state), before, `${name}: it did nothing`);
    undo(said);
    assert.deepEqual(plain(s.state), before, name);
  }
});
