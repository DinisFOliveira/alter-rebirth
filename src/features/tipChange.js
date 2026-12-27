/**
 * What changed since you took up a tip (pure logic), from what you already log: the four weeks before it against the four
 * after. It says what the numbers were and never why. What you ticked on your first day on a page is what you already did,
 * so it has nothing to compare; and when the next tip of that page starts, this one stops counting.
 */
import { fmtDuration } from './clock';
import { shiftDay } from './dates';
import { isWeekly } from './habitPresets';
import { tipsKey, tipsOf } from './habitTips';
import { isPaused } from './pauses';
import { sleepMinutes } from './sleep';
import { litres } from './water';
import { isVacation } from './wellbeing';

const WINDOW = 28; // days looked at on each side
const ENOUGH = 10; // of them with something logged, before an average says anything
const SURE = 2.4; // this many times what chance alone would give, as in alterFacts.js
const to5 = (mins) => Math.round(mins / 5) * 5;

/** `what` it is, `of`: the number of a day (null: not logged), `least`: the smallest change worth a word. More is better in all. */
const SLEEP = { what: 'Your sleep', of: (state, d) => sleepMinutes(state.sleep?.[d]) || null, least: 15, show: (v) => fmtDuration(to5(v)), unit: 'a night' };
const WATER = { what: 'Water', of: (state, d) => state.water?.[d] || null, least: 200, show: (v) => litres(Math.round(v / 100) * 100), unit: 'a day' };
const PROTEIN = { what: 'Protein', of: (state, d) => state.body?.food?.[d]?.protein || null, least: 8, show: (v) => `${Math.round(v)} g`, unit: 'a day' };
const MOOD = { what: 'Your mood', of: (state, d) => state.journal?.[d]?.mood || null, least: 0.3, show: (v) => v.toFixed(1), unit: 'of 5 in mood' };

const MEASURE = {
  Sleep: SLEEP, 'Sleep schedule': SLEEP, 'No phone in bed': SLEEP, 'No late caffeine': SLEEP, 'Low screen time': SLEEP, 'Morning sunlight': SLEEP,
  Water: WATER,
  Protein: PROTEIN, Macros: PROTEIN,
  Meditate: MOOD, Breathe: MOOD, Journal: MOOD, '3 good things': MOOD, 'Get outside': MOOD, 'See friends': MOOD, 'Call family': MOOD, 'Family time': MOOD, 'Hobby time': MOOD,
};

/** How often the habit of a page gets done, from the first time you did it. */
function doing(state, key) {
  const habit = (state.habits || []).find((h) => tipsKey(h.name) === key);
  if (!habit) return null;
  const did = (d) => !!state.completions?.[d]?.includes(habit.id);
  const first = Object.keys(state.completions || {}).filter(did).sort()[0];
  const of = (_, d) => (!first || d < first || isVacation(state, d) || isPaused(state, habit.id, d) ? null : did(d) ? 1 : 0);
  // A week has its own rhythm: anything shorter than two of them only says which days they were.
  return isWeekly(habit)
    ? { what: habit.name, of, least: 0.07, enough: 14, show: (v) => (v * 7).toFixed(1).replace('.0', ''), unit: 'times a week' }
    : { what: habit.name, of, least: 0.1, enough: 14, show: (v) => `${Math.round(v * 100)}%`, unit: 'of days' };
}

const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
/** How sure an average is: its margin of error, squared. */
const doubt = (list) => {
  const m = average(list);
  return list.reduce((n, v) => n + (v - m) ** 2, 0) / (list.length - 1) / list.length;
};
const daysIn = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = shiftDay(d, 1)) out.push(d);
  return out;
};
const later = (a, b) => (a > b ? a : b);
const sooner = (a, b) => (a < b ? a : b);

/** The day each tip of a page was taken up: { id: day }, the page's own and yours. */
function starts(state, key) {
  const all = { ...state.tipsSince?.[key] };
  for (const t of tipsOf(state, key)) if (t.done && t.since) all[t.id] = t.since;
  return all;
}

/**
 * For the tip `id` of a page: null when it was already yours from the start, or { since, what, before, after, unit, turn }
 * with `turn` 1 when it clearly went up, -1 down and 0 when it stayed the same. Without enough days there is only `since`.
 */
export function tipChange(state, key, id, today) {
  const all = starts(state, key);
  const since = all[id];
  const days = Object.values(all).sort();
  if (!since || since === days[0] || since > today) return null;
  const last = shiftDay(today, -1);
  const next = days.find((d) => d > since);
  const alone = days.filter((d) => d === since).length === 1;
  const had = days.filter((d) => d < since && d !== days[0]).pop();
  if (!alone) return { since };
  // The day itself is neither one nor the other.
  const before = daysIn(later(shiftDay(since, -WINDOW), had ? shiftDay(had, 1) : ''), shiftDay(since, -1));
  const after = daysIn(shiftDay(since, 1), sooner(sooner(last, shiftDay(since, WINDOW)), next ? shiftDay(next, -1) : last));
  for (const measure of [MEASURE[key], doing(state, key)]) {
    if (!measure) continue;
    const [was, is] = [before, after].map((list) => list.map((d) => measure.of(state, d)).filter((v) => v != null));
    if (Math.min(was.length, is.length) < (measure.enough ?? ENOUGH)) continue;
    const by = average(is) - average(was);
    const margin = Math.sqrt(doubt(was) + doubt(is));
    const clear = Math.abs(by) >= measure.least && Math.abs(by) >= SURE * margin;
    return { since, what: measure.what, before: measure.show(average(was)), after: measure.show(average(is)), unit: measure.unit, turn: clear ? Math.sign(by) : 0 };
  }
  return { since };
}

/** The last tip after which something clearly went up: { name, …what tipChange gives }, or null. */
export function tipThatWorked(state, today) {
  const pages = new Set([...Object.keys(state.tipsSince ?? {}), ...Object.keys(state.tips ?? {})]);
  const all = [...pages].flatMap((key) =>
    Object.keys(starts(state, key)).map((id) => ({ name: tipsOf(state, key).find((t) => t.id === id)?.name ?? id.slice(id.indexOf('/') + 1), ...tipChange(state, key, id, today) }))
  );
  return all.filter((c) => c.turn > 0).sort((a, b) => (a.since < b.since ? 1 : -1))[0] ?? null;
}
