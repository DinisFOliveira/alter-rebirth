/** What is kind and true to say on a heavy day, from your own days (pure logic). For the 💙 card on Today. */
import { daysBetween, shiftDay } from './dates';
import { isPerfectDay } from './program';
import { hasWork, prsOn } from './training';
import { LOW_MOOD, LOW_MOOD_DAYS, lowMoodDays } from './wellbeing';

/** Days without a review that don't end a stretch, and how far back one still says something. */
const GAP = 2;
const LOOK_BACK = 365;
/** Longer than this, "it lasted 24 days" is no comfort. */
const SHORT = 14;
const RECENT = 30;

const moodOn = (state, day) => state.journal?.[day]?.mood ?? 0;

/** Heavy stretches that ended, oldest first: [{ from, to, days, after }], `after` the first better day. */
export function heavyStretches(state, today) {
  const days = Object.keys(state.journal || {}).filter((d) => d <= today && d > shiftDay(today, -LOOK_BACK) && moodOn(state, d) > 0).sort();
  const out = [];
  let run = null;
  for (const d of days) {
    if (moodOn(state, d) <= LOW_MOOD) {
      run = run && daysBetween(run.to, d) <= GAP + 1 ? { ...run, to: d, lows: run.lows + 1 } : { from: d, to: d, lows: 1 };
    } else {
      if (run && run.lows >= LOW_MOOD_DAYS) out.push({ from: run.from, to: run.to, days: daysBetween(run.from, run.to) + 1, after: d });
      run = null;
    }
  }
  return out;
}

/** "You have been here before", or null: none before, a long one, or this one has already lasted as long. */
export function beenHere(state, today) {
  const last = heavyStretches(state, today).at(-1);
  return last && last.days <= SHORT && last.days > lowMoodDays(state, today) ? `The last hard stretch lasted ${last.days} days, and then it got better.` : null;
}

const times = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** One good thing that did happen in the last month, a different kind each day; null when there is none. */
export function goodThing(state, today) {
  const days = Array.from({ length: RECENT }, (_, i) => shiftDay(today, -1 - i));
  const trained = days.filter((d) => hasWork(state.training?.sessions?.[d]));
  const record = trained.map((d) => prsOn(state.training, d)[0]).find(Boolean);
  const perfect = days.filter((d) => isPerfectDay(state, d)).length;
  const reviewed = days.filter((d) => state.journal?.[d]?.reviewed).length;
  const things = [
    record ? `a record on ${record}` : null,
    perfect ? times(perfect, 'perfect day', 'perfect days') : null,
    trained.length ? times(trained.length, 'workout', 'workouts') : null,
    reviewed > 1 ? `${reviewed} evenings when you stopped to look at your day` : null,
  ].filter(Boolean);
  return things.length ? `Also true, from the last month: ${things[Number(today.slice(8)) % things.length]}.` : null;
}
