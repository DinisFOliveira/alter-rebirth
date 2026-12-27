/** Protects what the alter and Today say about the habits still open: "the last one" only when it is, and nothing untrue about the hour or the day. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, setNow } = require('./harness.cjs');
const { demoPerson } = require('./people.cjs');
const app = createApp();
const { feature, store } = app;
const alterLines = feature('alterLines');
const program = feature('program');

test('the alter only says "just this one" when it is the only one', () => {
  const { VOICES, PLAIN, linesFor, pickLine, isLast } = alterLines;
  const today = '2026-12-24';
  const now = setNow(today, '18:00');
  for (const voice of VOICES) {
    assert.ok(voice.last.length >= 2);
    assert.ok(voice.last.every((line) => line.includes('{habit}')));
    for (const l of voice.todo)
      assert.ok(
        !/\b(just|only|last|almost|so close|one left|halfway|complete|then the day|today is|all that)\b/i.test(
          l.replace('It was only a dream', '').replace('I just like talking', ''),
        ),
        l,
      );
  }
  const demo = feature('demo').demoState(store.migrate, 'x', now, 7);
  const core = program.coreFor(demo, today);
  const withOpen = (left) => ({
    ...demo,
    badDays: {},
    vacations: [],
    journal: {},
    completions: { ...demo.completions, [today]: demo.habits.map((h) => h.id).filter((id) => !left.includes(id)) },
  });
  for (let level = 1; level <= 10; level++) {
    const voice = VOICES[level - 1];
    assert.equal(linesFor(withOpen(core.slice(0, 2)), now, level).lines, voice.todo);
    assert.equal(linesFor(withOpen([core[1]]), now, level).lines, voice.last);
    const extra = demo.habits.find((h) => !core.includes(h.id) && h.per !== 'week' && h.name !== 'Sleep').id;
    assert.equal(linesFor(withOpen([extra]), now, level).lines, voice.done, 'not core: the day is perfect already');
    assert.equal(linesFor(withOpen([extra]), now, level, 1).lines, PLAIN.extra, 'another tap may talk about the extra');
    const both = withOpen([core[0], extra]);
    assert.equal(linesFor(both, now, level, 0).lines, voice.last);
    assert.equal(linesFor(both, now, level, 1).lines, voice.todo);
    assert.equal(
      linesFor(withOpen(core.slice(0, 2)), now, level, 0, core[1]).habit,
      demo.habits.find((h) => h.id === core[1]).name,
      'the first tap follows the row',
    );
    assert.equal(linesFor(withOpen([]), now, level).lines, voice.done);
  }
  assert.ok(!pickLine(withOpen([core[0]]), now, 9).text.includes('{'));
  assert.equal(isLast(withOpen(core), today, { id: core[0] }), false);
});

const today = '2026-12-25';
const yesterday = '2026-12-24';
const now = setNow(today, '09:20');
const demo = demoPerson(app);
delete demo.demo;
const nextRules = feature('nextRules');
const dayLine = feature('dayLine');
const habitLines = feature('habitLines');
const person = { ...demo, badDays: {}, vacations: [], restart: null, prefs: { ...demo.prefs, promise: null, dropped: null }, parts: {} };
const core = program.coreFor(person, today);
assert.ok(core.length >= 3);
let edited;
let next;
test('a habit picked in the review of this morning is not "last night"', () => {
  const extra = person.habits.find((h) => !core.includes(h.id) && !h.parts && h.per !== 'week');
  edited = {
    ...person,
    completions: { ...person.completions, [today]: core.slice(1) },
    journal: {
      ...person.journal,
      [yesterday]: { ...person.journal?.[yesterday], focusHabit: extra.id, improve: 'Go to bed earlier', mood: 4 },
    },
  };
  next = nextRules.nextCore(edited, now);
  assert.ok(next.habit);
  assert.ok(!/last night/i.test(JSON.stringify(next)));
  if (next.habit.id === extra.id) {
    assert.equal(next.why, 'You picked it in your review');
    assert.notEqual(next.small, 'LAST ONE TODAY', 'not a core one');
  }
  edited = { ...edited, journal: { ...edited.journal, [yesterday]: { ...edited.journal[yesterday], focusHabit: null } } };
  next = nextRules.nextCore(edited, now);
  if (next.habit.id === core[0]) assert.match(next.small, /LAST ONE TODAY|FOR TONIGHT/);
});

test('a perfect day, and no core habits', () => {
  edited = { ...person, completions: { ...person.completions, [today]: [...core] } };
  next = nextRules.nextCore(edited, now);
  assert.equal(next.title, 'Perfect day');
  assert.equal(next.why, `All ${core.length} done`);
  // no core habits
  assert.equal(dayLine.dayLine({ ...person, habits: [], completions: {} }, today, 'open'), 'No core habits yet');
});

test('nothing is about the morning after midnight', () => {
  const morning = /morning/i;
  for (const h of person.habits) {
    const late = setNow(today, '00:40');
    for (const x of habitLines.habitLines(person, h, late)) {
      assert.ok(
        !morning.test(x) || /meditat|review|sleep/i.test(x) || habitLines.habitLines(person, h, setNow(today, '20:00')).includes(x),
        h.name + ': ' + x,
      );
    }
  }
});
