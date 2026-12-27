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

test('a habit made again is how you made it now, with its history', () => {
  const s = app.storeWith(copy(person));
  const { timesOf } = feature('habitWeek');
  const old = s.state.habits.find((h) => timesOf(h) === 7 && s.state.completions[today]?.includes(h.id)) || s.state.habits[0];
  s.do.deleteHabit(old.id);
  s.do.addHabit(old.name, '🎯', 'spirit', 3);
  const back = s.state.habits.find((h) => h.name === old.name);
  assert.deepEqual([back.id, back.emoji, back.stat, timesOf(back)], [old.id, '🎯', 'spirit', 3]);
});

test('two habits joined and split again: what you ticked in between stays', () => {
  const s = app.storeWith(copy(person));
  s.do.addHabit('Floss', '🦷', 'body');
  s.do.addHabit('Clean desk', '🧹', 'mind');
  s.do.addHabit('Call mum', '📞', 'spirit');
  const [a, b, c] = ['Floss', 'Clean desk', 'Call mum'].map((n) => s.state.habits.find((h) => h.name === n));
  s.do.setPref('promise', { id: b.id, day: today, at: now.getTime() + 3600000 });
  const split = s.do.mergeHabits(a.id, b.id, a);
  assert.equal(s.state.prefs.promise.id, a.id, 'the time you gave is of the one that stayed');
  s.do.toggleHabit(c.id, today);
  split();
  assert.ok(s.state.habits.some((h) => h.id === b.id));
  assert.ok(s.state.completions[today].includes(c.id));
  assert.equal(s.state.prefs.promise.id, b.id);
});

test('a rough day stops asking for a habit you delete', () => {
  const s = app.storeWith({ ...copy(person), badDays: {}, completions: { ...copy(person.completions), [today]: [] } });
  const { minimumIds, minimumDone } = feature('wellbeing');
  s.do.setBadDay(today, true);
  const [gone, ...rest] = minimumIds(s.state, today);
  assert.ok(rest.length, 'it asks for more than one');
  s.do.deleteHabit(gone);
  for (const id of rest) if (!(s.state.completions[today] || []).includes(id)) s.do.toggleHabit(id, today);
  assert.ok(minimumDone(s.state, today));
  setNow('2026-12-24', '09:00');
  assert.ok(minimumDone(s.state, today), 'and the next morning it is still done');
  setNow('2026-12-23', '13:30');
});

test('a cost added by mistake and taken off the same day never charged', () => {
  const s = app.storeWith(copy(person));
  const { subCharges } = feature('money');
  const before = subCharges(s.state, '2026-12-01', today).length;
  s.do.addSub({ name: 'Wrong one', amount: 9, dayOfMonth: 23 }, today);
  const id = s.state.money.subs.at(-1).id;
  assert.equal(subCharges(s.state, '2026-12-01', today).length, before + 1);
  s.do.deleteSub(id, today);
  assert.equal(subCharges(s.state, '2026-12-01', today).length, before);
});

test('a food of yours that is deleted is gone from the ones you had lately too', () => {
  const s = app.storeWith(copy(person));
  const made = s.do.addCustomFood({ name: 'My bread', serving: '1 slice', kcal: 100, protein: 4, carbs: 18, fat: 1, code: '123' });
  s.do.addDiary(today, 'snacks', made, 1);
  assert.ok(s.state.nutrition.recent.some((f) => f.name === 'My bread'));
  s.do.deleteCustomFood(made.id);
  assert.ok(!s.state.nutrition.recent.some((f) => f.name === 'My bread'));
});

test('a workout reopened and deleted takes the gym tick with it, and a finished one gets no empty rows', () => {
  const sets = [{ weight: 60, reps: 8, done: true }, { weight: 60, reps: 8, done: false }];
  const s = app.storeWith({ ...copy(person), completions: {} });
  s.do.addHabit('Gym', '🏋️', 'strength');
  const gym = s.state.habits.find((h) => feature('habitPresets').nameKey(h.name) === 'gym').id;
  s.do.startWorkout(today, null);
  s.do.addExercise(today, 'Bench press', 'chest');
  const at = s.state.training.sessions[today].exercises.length - 1;
  s.do.putBackSet(today, at, 0, sets[0]);
  s.do.finishWorkout(today, {});
  const was = copy(s.state.training.sessions[today]);
  s.do.putBackSet(today, 0, 0, sets[1]);
  assert.deepEqual(copy(s.state.training.sessions[today]), was);
  s.do.putBackExercise(today, 0, { name: 'Dips', muscle: 'chest', sets: [sets[1]] });
  assert.deepEqual(copy(s.state.training.sessions[today]), was);
  assert.ok(s.state.completions[today]?.includes(gym));
  s.do.reopenWorkout(today);
  s.do.deleteWorkout(today);
  assert.ok(!s.state.completions[today]?.includes(gym));
});

test('a suggestion you had before comes back with the look you gave it', () => {
  const s = app.storeWith({ ...copy(person), habits: [], archivedHabits: [{ id: 'old', name: 'Read', emoji: '🐙', stat: 'spirit', xp: 10, per: 'week', times: 3 }] });
  s.do.addHabits([{ name: 'Read', emoji: '📖', stat: 'mind', per: undefined }]);
  const [{ id, emoji, stat, times }] = s.state.habits;
  assert.deepEqual([id, emoji, stat, times], ['old', '🐙', 'spirit', 3]);
});
