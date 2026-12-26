/**
 * What a quit has built, and the plan for when it pulls (pure: no React). A slip starts a new run; it never takes away the
 * best one, the boats that got home (one for each clean day of all the runs), or the money kept.
 *
 * On each quit: plan { pull, instead }: when it pulls the most, and what you do then. A slip asks for both again.
 */
import { inRange, nowHHMM, shiftTime, toMin } from './clock';
import { parseDay } from './dates';
import { QUIT_MILESTONES, moneySaved } from './life';
import { autoSaved } from './money';
import { nightStart } from './sleep';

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
  'A whale in the bay',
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

/** What comes next in a run of `ms`: a milestone, your best run on the way back to it, and after the list every full year. */
function nextStep(ms, best) {
  const m = QUIT_MILESTONES.find((x) => x.days * DAY > ms);
  const step = m
    ? { label: m.label, at: m.days * DAY }
    : { label: `${Math.floor(ms / (365 * DAY)) + 1} years`, at: (Math.floor(ms / (365 * DAY)) + 1) * 365 * DAY };
  // Beating yourself is closer than the next round number. Not when they are the same day.
  if (best >= 2 * DAY && best > ms && step.at - best > DAY) return { label: 'your best run', at: best };
  return step;
}

/**
 * A quit at a glance: this run (`ms`), the best one, all the clean time, how many pieces the lighthouse has (0 to 11),
 * the boats that got home, how far out the boat of today is (`boat`, 0 to 1, and `homeAt`, when it gets there), what
 * comes next in this run with how far it is (`value`, counted from day one) and what is left, and the money kept (null
 * without a daily cost).
 */
export function quitLook(quit, nowMs) {
  const ms = Math.max(0, nowMs - quit.startedAt);
  const total = cleanTotal(quit, nowMs);
  const step = nextStep(ms, quit.bestMs || 0);
  const day = Math.floor(ms / DAY);
  return {
    ms,
    total,
    best: Math.max(quit.bestMs || 0, ms),
    again: cleanBefore(quit) > 0,
    built: reached(total),
    // Counted with this run's own days, so a window lights up at the moment the boat gets in.
    home: Math.floor(cleanBefore(quit) / DAY) + day,
    boat: ms / DAY - day,
    homeAt: quit.startedAt + (day + 1) * DAY,
    next: { label: step.label, value: ms / step.at, left: step.at - ms },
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

/** "04:07:33": the hours, minutes and seconds on top of the full days. */
export function clockText(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

/** When the boat that is out gets home: "at 18:41", or "tomorrow at 07:20". */
export function homeTime(look, now) {
  const at = new Date(look.homeAt);
  return `${at.getDate() === now.getDate() ? '' : 'tomorrow '}at ${nowHHMM(at)}`;
}

/** What the scene is, in a line under it. */
export const boatsText = (look, now) =>
  look.home
    ? `Every clean day brings one boat home: ${look.home} so far. The next gets in ${homeTime(look, now)}.`
    : `Every clean day brings one boat home and lights a window. The first gets in ${homeTime(look, now)}.`;

/** What to say under a milestone's party: the piece it adds, or just well done when earlier runs had built it already. */
export function cheerLine(quit, label) {
  const i = QUIT_MILESTONES.findIndex((m) => m.label === label);
  return i >= 0 && !cleanBefore(quit) ? `${quit.name}: ${PIECES[i].toLowerCase()}, new at your lighthouse.` : `${quit.name}: you're winning this one.`;
}

// ---------- The plan: when it pulls, and what you do then ----------

/** When it pulls. The ones with `hours` make the water rough at that time of the day; the others can come at any time. */
export const PULLS = [
  { key: 'morning', label: 'In the morning', hours: [['06:30', '10:00']] },
  { key: 'meals', label: 'After meals', hours: [['13:00', '15:00'], ['20:00', '22:00']] },
  { key: 'evening', label: 'In the evening', hours: [['18:00', '23:00']] },
  { key: 'bed', label: 'In bed', hours: 'bed' }, // around your own bedtime
  { key: 'bored', label: 'When I’m bored' },
  { key: 'stress', label: 'When I’m stressed' },
  { key: 'tired', label: 'When I’m tired' },
  { key: 'friends', label: 'With friends' },
];

const WALK = 'Walk for ten minutes';
const AWAY = 'Phone in another room';
const CALL = 'Call someone';

/** What usually pulls, and what can take its place, by what you are quitting. The first that matches the name counts. */
const KINDS = [
  { is: /gambl|\bbet(s|ting)?\b|casino|apost/, pulls: ['bored', 'evening', 'stress', 'friends', 'bed'], instead: [CALL, AWAY, WALK, 'Do ten push-ups'] },
  { is: /smok|cigar|tobac|tabac|vap(e|ing)|nicotin|snus|iqos|\bfumar/, pulls: ['meals', 'friends', 'stress', 'morning', 'bored'], instead: [WALK, 'Drink a glass of water', 'Chew gum', 'Brush my teeth'] },
  { is: /porn|nsfw|fap/, pulls: ['bed', 'bored', 'stress', 'evening', 'tired'], instead: [AWAY, 'Do ten push-ups', 'Take a shower', 'Go where people are'] },
  { is: /energy|(soft|sugary|fizzy) drink|caffein|cafein|coffee|\bcaf[eé]\b|red ?bull|monster|soda|\bcola\b|refriger/, pulls: ['tired', 'meals', 'morning', 'friends', 'stress'], instead: ['Cold sparkling water', WALK, 'Nap for 20 minutes', 'Eat some fruit'] },
  { is: /alcohol|alcool|drinking|\bdrinks?\b|\bbeber\b|\bbeers?\b|\bwine\b|cerveja|vinho|vodka|whisk|spirits/, pulls: ['friends', 'evening', 'stress', 'bored', 'meals'], instead: ['Order sparkling water', CALL, WALK, 'Go home early'] },
  { is: /scroll|insta|tiktok|reels|shorts|youtube|twitter|reddit|phone|social|screen|gam(es?|ing)\b|telem/, pulls: ['bed', 'bored', 'evening', 'morning', 'stress'], instead: [AWAY, 'Read two pages', WALK, 'Take a shower'] },
  { is: /sugar|a[cç]ucar|sweet|candy|choco|\bdoces?\b|junk|fast ?food|snack/, pulls: ['meals', 'evening', 'stress', 'bored', 'tired'], instead: ['Eat some fruit', 'Brush my teeth', 'Make tea', WALK] },
];
const ANY = { pulls: ['bed', 'evening', 'bored', 'stress', 'friends'], instead: [WALK, AWAY, 'Drink a glass of water', CALL] };

const plain = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** What to offer for a quit: { pulls (the ones of PULLS, what fits this hour first when there is a `now`), instead (texts) }. */
export function offersFor(state, name, now = null) {
  const { pulls, instead } = KINDS.find((k) => k.is.test(plain(name))) || ANY;
  const all = pulls.map((key) => PULLS.find((p) => p.key === key));
  const fits = (p) => !!now && isIn(hoursOf(state, p), now);
  return { pulls: [...all.filter(fits), ...all.filter((p) => !fits(p))], instead };
}

export const pullOf = (quit) => PULLS.find((p) => p.key === quit?.plan?.pull) || null;

const BED = [-30, 120]; // minutes around your bedtime

/** The hours of a pull, [['HH:MM', 'HH:MM']], or none. */
export function hoursOf(state, pull) {
  if (pull?.hours !== 'bed') return pull?.hours || [];
  const bed = nightStart(state);
  return [BED.map((m) => shiftTime(bed, m))];
}

const isIn = (hours, now) => hours.some(([from, to]) => inRange(nowHHMM(now), from, to));

/** Is it pulling now? True in the hours your plan is about. */
export const isRough = (state, quit, now) => isIn(hoursOf(state, pullOf(quit)), now);

/** The quit whose hard hours are now, when its plan says what to do: the youngest one pulls the most. Or null. */
export const roughNow = (state, now) =>
  [...(state.quits || [])].sort((a, b) => b.startedAt - a.startedAt).find((q) => q.plan?.instead && isRough(state, q, now)) || null;

/** Days of a run in which the plan also comes as a reminder. Most runs that end, end early; after that it stops by itself. */
export const EARLY_DAYS = 14;
const AHEAD = 30; // minutes before

/** The reminder of a day: half an hour before the hard hours of a young run, one at most. It never says what it is about: other people see a lock screen. */
export function roughReminder(state, day) {
  for (const q of state.quits || []) {
    const [first] = hoursOf(state, pullOf(q));
    if (!first || !q.plan.instead) continue;
    const early = shiftTime(first[0], -AHEAD);
    // The morning starts when you wake up.
    const wake = state.reminders?.schedule?.wake;
    const at = q.plan.pull === 'morning' && wake > early ? wake : early;
    const age = parseDay(day).getTime() + toMin(at) * 60000 - q.startedAt;
    if (age < 0 || age > EARLY_DAYS * DAY) continue;
    return { key: 'rough', at, title: '🌊 Rough water ahead', body: `Your plan: ${q.plan.instead[0].toLowerCase()}${q.plan.instead.slice(1)}.`, open: 'today' };
  }
  return null;
}

// ---------- The ten minutes ----------

/** Long enough for most urges to fade, short enough to say yes to. */
export const WAVE_MS = 10 * 60 * 1000;
const LINGER = 20 * 60 * 1000; // after it ends, how long opening it again still shows how it went

/** The ten minutes going on for a quit: { left, share } (share 1: they are over), or null. */
export function waveNow(state, quitId, nowMs) {
  const w = state.prefs?.wave;
  if (!w || w.id !== quitId || nowMs > w.endsAt + LINGER) return null;
  const left = Math.max(0, w.endsAt - nowMs);
  return { left, share: Math.min(1, 1 - left / WAVE_MS) };
}

// ---------- Care and money ----------

const RISKY = /alcohol|alcool|drinking|\bdrinks?\b|\bbeber\b|\bbeers?\b|\bwine\b|\bcervejas?\b|\bvinho\b|vodka|whisk|\bgin\b|spirits|benzo|xanax|alprazolam|valium|diazepam|lorazepam|bromazepam|clonazepam|rivotril|victan|lexotan|sedoxil|sleeping pill|zolpidem|calmante|ansiolitic|comprimidos? para dormir|opioid|opiate|heroin|tramadol|oxyco|codein|methadon|metadona|\bghb\b/;

const SOFT_DRINK = /energy|soft|sugar|fizzy|soda|\bcola\b|coffee|caffein/;

/** Things a body that has them every day must not be cut off from at once. Then the page says so before anything else. */
export const needsCare = (name) => RISKY.test(plain(name)) && !SOFT_DRINK.test(plain(name));
export const CARE = 'If you use it every day, don’t stop all at once on your own: that can be dangerous. Talk to a doctor first. Shaking, confusion or a seizure: call 112.';

/**
 * The money of a quit: { total, used, free }. `free` is what is left to spend or to put in a goal: no more than the whole
 * app still has (autoSaved in money.js), as it can also be moved from Money.
 */
export function keptOf(state, quit, nowMs) {
  const total = moneySaved(quit, nowMs) ?? quit.kept ?? 0;
  const free = Math.max(0, Math.min(total - (quit.used || 0), autoSaved(state, nowMs).free));
  return { total, used: quit.used || 0, free: Math.round(free * 100) / 100 };
}

const WORTH_ASKING = 10;
/** Is it time to ask what to do with it? With a little money together, and then after about as much again as when you said to keep it. */
export const asksKept = (quit, { free }) => free >= WORTH_ASKING && free >= 2 * (quit.keepUp || 0);

/** What has come in since you last looked at a quit, or 0. Of one you never looked at, only the last day's. */
export const newlyKept = (quit, total) => Math.max(0, Math.round((total - (quit.seenKept ?? total - (quit.perDay || 0))) * 100) / 100);

/** What the money kept could pay for: the dearest thing on your wish list it covers, or the cheapest one when it is not far. */
export function keptBuys(wishes, kept) {
  const open = (wishes || []).filter((w) => !w.done && w.price > 0).sort((a, b) => b.price - a.price);
  const paid = open.find((w) => w.price <= kept);
  if (paid) return { name: paid.name, left: 0 };
  const near = open[open.length - 1];
  return near && kept >= near.price / 4 ? { name: near.name, left: near.price - kept } : null;
}
