/** What MoodChart.js draws: how you felt in the last month's reviews, and what your good days have in common. */
import { shiftDay } from './dates';
import { focusTimeOn } from './life';
import { hasCore, isPerfectDay } from './program';
import { SLEEP_GOAL_MIN, sleepMinutes } from './sleep';
import { hasWork } from './training';
import { isVacation } from './wellbeing';

export const MOOD_DAYS = 30;
/** With fewer reviews there is no line to draw. */
export const MIN_MOODS = 3;
/** What goes together is looked for further back: a month has too few days of each kind. */
const LINK_DAYS = 90;
const EACH = 5; // at least this many days of each kind
const CLEAR = 0.5; // this much apart, on a scale of 1 to 5
const SURE = 2.4; // and this many times what chance alone would give

const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const spread = (list) => {
  const m = average(list);
  return list.reduce((n, v) => n + (v - m) ** 2, 0) / (list.length - 1);
};
const rate = (n) => (n >= 1 && n <= 5 ? n : null);

/** The last month: { days: [{ day, mood, energy, line }], count, avg, up }. `line` is the average of the days around it. */
export function moodLook(state, today) {
  const at = (day) => rate(state.journal?.[day]?.mood);
  const days = Array.from({ length: MOOD_DAYS }, (_, i) => {
    const day = shiftDay(today, i + 1 - MOOD_DAYS);
    return { day, mood: at(day), energy: rate(state.journal?.[day]?.energy) };
  });
  const moods = days.map((d) => d.mood).filter(Boolean);
  const before = Array.from({ length: MOOD_DAYS }, (_, i) => at(shiftDay(today, i + 1 - 2 * MOOD_DAYS))).filter(Boolean);
  const avg = moods.length ? average(moods) : null;
  return {
    days: days.map((d, i) => {
      const near = days.slice(Math.max(0, i - 3), i + 4).map((x) => x.mood).filter(Boolean);
      return { ...d, line: near.length > 1 ? average(near) : null };
    }),
    count: moods.length,
    avg,
    // Against the month before, once both have enough reviews to be fair.
    up: moods.length >= 8 && before.length >= 8 ? avg - average(before) : null,
  };
}

const sleptWell = (state, d) => {
  const mins = sleepMinutes(state.sleep?.[d]);
  if (mins > 0) return mins >= SLEEP_GOAL_MIN;
  const said = state.journal[d]?.sleep;
  return said ? ['7-8', '8-9', '9+'].includes(said) : null;
};
const time = (key) => (state, d) => {
  const said = state.journal[d]?.time;
  return Array.isArray(said) && said.length ? said.includes(key) : null;
};

/** What a day can have or not (null: nobody knows), how the sentence starts and what its two bars are called. */
const LINKS = [
  { key: 'sleep', has: sleptWell, text: 'After 7 h or more of sleep', less: 'After less', bars: ['7 h or more', 'Less'] },
  { key: 'train', has: (state, d) => hasWork(state.training?.sessions?.[d]), text: 'On days you train', less: 'On the others', bars: ['Trained', 'Rest days'] },
  { key: 'perfect', has: (state, d) => (hasCore(state, d) && !isVacation(state, d) ? isPerfectDay(state, d) : null), text: 'On perfect days', less: 'On the others', bars: ['Perfect days', 'Other days'] },
  { key: 'outdoors', has: time('outdoors'), text: 'On days with time outdoors', less: 'On the others', bars: ['Outdoors', 'Other days'] },
  { key: 'people', has: time('people'), text: 'On days with friends or family', less: 'On the others', bars: ['With people', 'Other days'] },
  { key: 'focus', has: (state, d) => focusTimeOn(state, d) > 0, text: 'On days with a focus block', less: 'On the others', bars: ['With focus', 'Other days'] },
];

/**
 * The thing your better days have in common the most: { key, text, rows: [{ label, mood, days }] }, or null while
 * nothing is clear. Only things that go with a better mood: the other way round it would read as advice to sleep less.
 */
export function moodLink(state, today) {
  const days = Array.from({ length: LINK_DAYS }, (_, i) => shiftDay(today, -i)).filter((d) => rate(state.journal?.[d]?.mood));
  let best = null;
  for (const link of LINKS) {
    const yes = [];
    const no = [];
    for (const d of days) {
      const has = link.has(state, d);
      if (has != null) (has ? yes : no).push(state.journal[d].mood);
    }
    if (yes.length < EACH || no.length < EACH) continue;
    const gap = average(yes) - average(no);
    // Welch's t: the gap against how much moods vary anyway. A mood that never varies isn't surer than one that hardly does.
    const sure = gap / Math.sqrt(Math.max(0.1, spread(yes)) / yes.length + Math.max(0.1, spread(no)) / no.length);
    if (gap < CLEAR || sure < SURE || (best && best.sure >= sure)) continue;
    const [a, b] = [average(yes), average(no)];
    best = {
      key: link.key,
      sure,
      text: `${link.text}, your mood is ${a.toFixed(1)}. ${link.less}, ${b.toFixed(1)}.`,
      rows: [
        { label: link.bars[0], mood: a, days: yes.length },
        { label: link.bars[1], mood: b, days: no.length },
      ],
    };
  }
  return best;
}
