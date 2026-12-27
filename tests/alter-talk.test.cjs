/** Protects what the alter says when tapped: short lines, none twice in a row, about the right habit, and soft on bad days. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const alterLines = feature('alterLines');

const today = '2026-12-22';
const timeAt = (h, m = 0) => new Date(2026, 11, 22, h, m);
const habit = (id, name, x = {}) => ({ id, name, ...x });
const person = (x = {}) => ({
  habits: [
    habit('r', 'Read', { when: 'day' }),
    habit('w', 'Weigh in', { when: 'morning' }),
    habit('c', 'Creatine', { when: 'day' }),
    habit('n', 'No phone in bed', { when: 'evening' }),
    habit('k', 'Call a friend', { per: 'week' }),
  ],
  completions: {},
  journal: {},
  program: { coreIds: ['w', 'c'] },
  reminders: { schedule: { bed: '23:30', wake: '07:30' } },
  ...x,
});
test('every line is short, whole and said by one voice only', () => {
  assert.equal(alterLines.VOICES.length, 10);
  const lines = alterLines.VOICES.flatMap((v) => {
    assert.ok(v.bed.length >= 7);
    assert.ok(v.todo.length >= 8);
    assert.ok(v.last.length >= 4);
    assert.ok(v.done.length >= 5);
    v.todo.forEach((l) => assert.equal(l.split('{habit}').length, 2, l));
    [...v.bed, ...v.done].forEach((l) => assert.ok(!l.includes('{habit}'), l));
    return [...v.bed, ...v.todo, ...v.last, ...v.done];
  });
  assert.equal(new Set(lines).size, lines.length, 'no line twice');
  for (const l of [
    ...lines,
    ...Object.values(alterLines.SOFT).flat(),
    ...Object.values(alterLines.PLAIN).flat(),
    ...alterLines.WORLD.flatMap((w) => Object.values(w).flat()),
  ]) {
    assert.ok(l.length <= 88, l);
    assert.ok(!/[—–]/.test(l), l);
    assert.ok(/[.!?]$/.test(l), l);
  }
});

test('which habits it speaks of', () => {
  const missing = (s, t) => alterLines.missingHabits(s, t).map((h) => h.name);
  assert.deepEqual(missing(person(), timeAt(10)), ['Weigh in', 'Creatine', 'Read'], 'core first, evening ones later, weekly never');
  assert.deepEqual(missing(person({ completions: { [today]: ['w'] } }), timeAt(18)), ['Creatine', 'Read', 'No phone in bed']);
});

test('what it says at each hour, level and kind of day', () => {
  const say = (s, t, lv, last, r = 0) => alterLines.pickLine(s, t, lv, last, r);
  assert.ok(alterLines.VOICES[1].bed.includes(alterLines.pickLine(person(), timeAt(23, 45), 2, null, 0).line));
  assert.equal(say(person(), timeAt(23, 45), 2).text, 'You want to see goals like this? Pathetic.');
  assert.ok(/go to sleep!$/.test(say(person(), timeAt(23, 45), 9).text));
  let answer = say(person(), timeAt(10), 3);
  assert.ok(/weigh in|scale/i.test(answer.text), answer.text);
  answer = say(person(), timeAt(10), 3, answer);
  assert.ok(/creatine/i.test(answer.text), 'the next tap is about the next one');
  const allDone = { [today]: ['w', 'c', 'r', 'n'] };
  assert.ok(alterLines.VOICES[4].done.includes(say(person({ completions: allDone }), timeAt(20), 5).line));
  assert.ok(alterLines.SOFT.rough.includes(say(person({ badDays: { [today]: true } }), timeAt(12), 2).line), 'soft on a rough day');
  assert.ok(
    alterLines.SOFT.bed.includes(say(person({ journal: { [today]: { mood: 1 }, '2026-12-21': { mood: 2 } } }), timeAt(23, 40), 2).line),
    'soft after low days',
  );
  assert.ok(!alterLines.SOFT.bed.includes(say(person({ journal: { '2026-12-21': { mood: 2 } } }), timeAt(23, 40), 2).line));
  assert.ok(/vacation|counted/.test(say(person({ vacations: [{ from: today, to: null }] }), timeAt(12), 4).text));
  assert.ok(say(person({ habits: [habit('q', 'Drink $& water', { when: 'day' })] }), timeAt(12), 2).text.includes('Drink $& water'));
  for (let lv = 0; lv <= 12; lv++) {
    let last = null;
    for (let n = 0; n < 40; n++) {
      const t = timeAt(n % 24, n);
      const answer = say(person(), t, lv, last, (n * 0.37) % 1);
      assert.ok(answer.text && !/[{}]|undefined/.test(answer.text), answer.text);
      if (last) assert.notEqual(answer.line, last.line);
      last = answer;
    }
  }
  assert.ok(say(person({ habits: [] }), timeAt(12), 1).text);
});
