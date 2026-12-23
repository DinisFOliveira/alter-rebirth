/**
 * What a quit has built (pure: no React). A slip starts a new run; it never takes away the best one, the clean time of
 * all of them together, or the money kept. The lighthouse is built from all the clean time, so it only ever grows.
 */
import { QUIT_MILESTONES, moneySaved } from './life';

const DAY = 24 * 60 * 60 * 1000;

/** What each milestone adds to the lighthouse, in the order of QUIT_MILESTONES. */
export const PIECES = [
  'The first stones',
  'A door',
  'Half a tower',
  'The whole tower',
  'The great light',
  'Steps and a jetty',
  'A house',
  'A boat finds its way',
  'Northern lights',
  'Sunrise',
  'A harbour',
];

/**
 * The clean time of the runs before this one. Slips from before it was counted left only the best run behind: that much
 * is certain.
 */
export const cleanBefore = (quit) => quit.cleanMs ?? (quit.resets > 0 ? quit.bestMs || 0 : 0);

/** All the clean time there is, this run included. */
export const cleanTotal = (quit, nowMs) => cleanBefore(quit) + Math.max(0, nowMs - quit.startedAt);

const reached = (ms) => QUIT_MILESTONES.filter((m) => m.days * DAY <= ms).length;

/** The milestone after `ms`: the ones on the list, and after them every full year. */
function nextStep(ms) {
  const m = QUIT_MILESTONES.find((x) => x.days * DAY > ms);
  if (m) return { label: m.label, at: m.days * DAY };
  const years = Math.floor(ms / (365 * DAY)) + 1;
  return { label: `${years} years`, at: years * 365 * DAY };
}

/**
 * A quit at a glance: this run (`ms`), the best one, all the clean time, how many pieces the lighthouse has (0 to 11),
 * the next milestone of this run with how far it is (`value`, counted from day one) and what is left, the next piece
 * with its days to go, and the money kept (null without a daily cost).
 */
export function quitLook(quit, nowMs) {
  const ms = Math.max(0, nowMs - quit.startedAt);
  const total = cleanTotal(quit, nowMs);
  const step = nextStep(ms);
  const built = reached(total);
  return {
    ms,
    total,
    best: Math.max(quit.bestMs || 0, ms),
    again: cleanBefore(quit) > 0,
    built,
    next: { label: step.label, value: ms / step.at, left: step.at - ms },
    piece: built < PIECES.length ? { name: PIECES[built], label: QUIT_MILESTONES[built].label, left: QUIT_MILESTONES[built].days * DAY - total } : null,
    saved: moneySaved(quit, nowMs) ?? (quit.kept > 0 ? quit.kept : null),
  };
}

/** A clean time as one big number and its small rest: ["12", "days"], ["5", "hours"], ["18", "min"]. */
export function bigTime(ms) {
  const min = Math.floor(Math.max(0, ms) / 60000);
  if (min >= 1440) return [String(Math.floor(min / 1440)), min >= 2880 ? 'days' : 'day'];
  if (min >= 60) return [String(Math.floor(min / 60)), min >= 120 ? 'hours' : 'hour'];
  return [String(min), 'min'];
}

/** What is left, in words: "in 3 days", "in 5 h", "in 12 min". */
export function inTime(ms) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  if (min > 2880) return `in ${Math.ceil(min / 1440)} days`;
  if (min > 60) return `in ${Math.ceil(min / 60)} h`;
  return `in ${min} min`;
}

/** Whole days in words: "1 day", "47 days", and "under a day" for the first one. */
export function daysText(ms) {
  const d = Math.floor(ms / DAY);
  return d < 1 ? 'under a day' : `${d} day${d === 1 ? '' : 's'}`;
}

/** "04:07:33": the hours, minutes and seconds on top of the full days. */
export function clockText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

/** What to say under a milestone's party: the piece it adds, or just well done when earlier runs had built it already. */
export function cheerLine(quit, label) {
  const i = QUIT_MILESTONES.findIndex((m) => m.label === label);
  return i >= 0 && !cleanBefore(quit) ? `${quit.name}: ${PIECES[i].toLowerCase()}, new on your rock.` : `${quit.name}: you're winning this one.`;
}
