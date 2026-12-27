/** Protects what the buttons of a workout do: an Undo that puts everything back, a swap that can be taken back, and the program you follow. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { any, createApp, setNow } = require('./harness.cjs');

const today = '2026-12-24';
setNow(today, '18:00');
const app = createApp();
const { store } = app;
const upperLower = app.feature('training').fromLibrary('ul4', 'p1');
const atHome = { ...app.feature('training').fromLibrary('ul4', 'p2'), name: 'At home' };

const asked = { alert: null, actions: null, toast: null };
let open = null; // the store, as the screens see it
let slots = []; // what the component on screen remembers
let slot = 0;
const useState = (first) => {
  const at = slot++;
  if (!(at in slots)) slots[at] = typeof first === 'function' ? first() : first;
  return [slots[at], (next) => (slots[at] = typeof next === 'function' ? next(slots[at]) : next)];
};
const components = { ...Object.fromEntries(['Button', 'Card', 'IconButton', 'KeyboardDoneBar', 'PageSheet', 'ProgressBar', 'PromptModal', 'Segments', 'Title'].map((n) => [n, n])), showActions: (_, options) => (asked.actions = options.filter(Boolean)) };
const toast = { showToast: (text, action) => (asked.toast = { text, action }) };
const storeMock = { useStore: () => open, dayKey: app.dates.dayKey, addDays: app.dates.addDays };
const { feature } = createApp({
  mocks: {
    react: { useState },
    'react-native': { ...Object.fromEntries(['Pressable', 'ScrollView', 'Text', 'TextInput', 'View'].map((n) => [n, n])), Alert: { alert: (title, text, buttons) => (asked.alert = { title, buttons }) }, Animated: any, AppState: any, Dimensions: any, Easing: any, Keyboard: any, Platform: { OS: 'ios', select: (x) => x.ios ?? x.default }, StyleSheet: { create: (x) => x, flatten: (x) => x, hairlineWidth: 0.5 } },
    './components': components,
    '../components': components,
    './toast': toast,
    '../toast': toast,
    './store': storeMock,
    '../store': storeMock,
    '../now': { useNow: () => new Date() },
  },
});

/** Everything on the screen, flat. */
const flat = (node) => (Array.isArray(node) ? node.flatMap(flat) : node?.props ? [node, ...flat(node.props.children)] : []);
const draw = (Component, props = {}) => {
  slot = 0;
  open = app.open();
  return flat(Component(props));
};
const start = (training) => {
  app.open({ ...store.migrate({ ...store.makeDefaultState(), habits: [] }), training });
  slots = [];
};
const workout = () => app.state().training.sessions[today];
const planOf = (id) => app.state().training.programs.find((p) => p.id === id);
const drawTrain = () => draw(feature('screens/TrainScreen').default);
/** The card of an exercise, drawn with what the page gives it. */
const card = (i) => {
  const { ExerciseCard } = feature('WorkoutLogger');
  const { props } = drawTrain().filter((x) => x.type === ExerciseCard)[i];
  const page = slots;
  slots = [];
  const drawn = draw(ExerciseCard, props);
  slots = page;
  return { props, drawn };
};
const choose = (options, label) => options.find((x) => (x.label ?? x.text) === label).onPress();
const inWorkout = () => {
  start({ programs: [upperLower, atHome], programId: 'p1', sessions: {} });
  app.open().startWorkout(today, 'd1');
};

test('a deleted set put back puts the program back too', () => {
  for (const answer of ['Change plan', 'Just today']) {
    inWorkout();
    const sets = workout().exercises[0].sets.length;
    card(0).drawn.find((x) => x.props.onMenu).props.onMenu();
    choose(asked.actions, 'Delete set');
    assert.equal(asked.alert.title, `${sets - 1} sets from now on?`);
    choose(asked.alert.buttons, answer);
    assert.equal(planOf('p1').days[0].exercises[0].sets, answer === 'Change plan' ? sets - 1 : sets);
    drawTrain();
    asked.toast.action.onPress();
    assert.equal(workout().exercises[0].sets.length, sets);
    assert.equal(planOf('p1').days[0].exercises[0].sets, sets, answer);
  }
});

test('a swap after sets were ticked can be taken back', () => {
  inWorkout();
  app.open().updateSet(today, 0, 0, { kg: 60, reps: 8, done: true });
  const before = workout().exercises;
  asked.toast = null;
  const swap = (i, name) => {
    drawTrain().filter((x) => x.type === feature('WorkoutLogger').ExerciseCard)[i].props.onSwap();
    drawTrain().find((x) => x.type === feature('ExercisePicker').default).props.onPick(name);
  };
  swap(1, 'Dumbbell row');
  assert.equal(asked.toast, null, 'nothing was lost');
  swap(0, 'Dumbbell bench press');
  assert.equal(workout().exercises[0].name, 'Dumbbell bench press');
  asked.toast.action.onPress();
  assert.deepEqual(workout().exercises[0], before[0]);
  assert.equal(workout().exercises.length, before.length);
  // Moved to the end before the Undo: only the one swapped in goes.
  const names = () => workout().exercises.map((e) => e.name).sort();
  const had = names();
  swap(0, 'Dumbbell bench press');
  app.open().moveExercise(today, 0, before.length - 1);
  asked.toast.action.onPress();
  assert.deepEqual(names(), had);
});

test('changing a program you do not follow leaves you on yours', () => {
  const save = (id) => {
    inWorkout();
    let closed = false;
    const sheet = draw(feature('ProgramSheet').default, { visible: true, start: { view: 'edit', id }, onClose: () => (closed = true) });
    const programs = sheet.find((x) => typeof x.type === 'function');
    slots = [];
    const editor = draw(programs.type, programs.props).find((x) => x.props.onSave);
    editor.props.onSave({ ...editor.props.view.draft, name: 'New name' });
    assert.equal(planOf(id).name, 'New name');
    assert.equal(app.state().training.programId, 'p1');
    return closed;
  };
  assert.equal(save('p1'), true);
  assert.equal(save('p2'), false, 'back to the list, where the change is');
});

test('no rest is counted after the last set of the workout', () => {
  inWorkout();
  const exercises = workout().exercises;
  exercises.forEach((ex, i) => ex.sets.forEach((_, j) => app.open().updateSet(today, i, j, { kg: 60, reps: 8, done: i + 1 < exercises.length || j + 1 < ex.sets.length })));
  const { ExerciseCard } = feature('WorkoutLogger');
  const last = () => drawTrain().filter((x) => x.type === ExerciseCard).at(-1).props;
  last().onSetDone(90, false);
  assert.equal(last().rest.target, 90, 'one more set to go');
  app.open().updateSet(today, exercises.length - 1, exercises.at(-1).sets.length - 1, { done: true });
  assert.equal(last().rest, null);
});
