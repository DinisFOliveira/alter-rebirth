/**
 * Sleep, logged in the morning with two taps.
 * state.sleep = { wakeDay: { bed: 'HH:MM', wake: 'HH:MM' } }
 * state.lateNights = { day: 'HH:MM' }: the latest time the app was open between 01:00 and 05:00 (automatic).
 * state.bedTaps = { wakeDay: 'HH:MM' }: when you tapped "Going to sleep" in night mode.
 * state.reminders.schedule = { bed, wake }: the bedtime for tonight and when you get up. On the way to an earlier one it also
 * has { goal, since, moved }, and `fixed` once you said no to that.
 */
import { addDays, dayKey, shiftDay } from './dates';
import { fromMin, inRange, minutesBetween, roundQuarter, shiftTime } from './clock';
import { timeOf } from './reminderTimes';

export const SLEEP_GOAL_MIN = 7 * 60;
export const LATE_FROM = '01:00';
export const LATE_TO = '05:00';
const MORNING = '10:00';

/** The night mode sleep screen. Each person can still switch it off in Reminders. */
export const NIGHT_SCREEN = true;

/** Your bedtime, or 45 min after the wind-down reminder until you give one. */
export const nightStart = (state) => state.reminders?.schedule?.bed ?? shiftTime(timeOf(state.reminders || {}, 'bed'), 45);

/**
 * The night screen follows the sleep times you gave (reminders.schedule: { bed, wake }), so without them it
 * never shows. It ends an hour before you get up: waking a little early isn't staying up late. And at ten in the morning
 * at the latest: after some late nights your usual hour to get up can be past noon, and it told you to sleep at lunch.
 * Whoever goes to bed in the morning still has it for four hours.
 */
export function inNight(state, hhmm) {
  const t = state.reminders?.schedule;
  if (!t) return false;
  const long = minutesBetween(t.bed, t.wake);
  const night = long > 3 * 60 ? long - 60 : long;
  const longest = Math.max(minutesBetween(t.bed, MORNING), 4 * 60);
  return inRange(hhmm, t.bed, shiftTime(t.bed, Math.min(night, longest)));
}

/** You slept tonight and are up already: a night of five hours or more is in, and it ended after tonight's bedtime. */
export function isUp(state, day, hhmm) {
  const night = state.sleep?.[day];
  const bed = state.reminders?.schedule?.bed;
  if (!night || !bed || night.wake > hhmm || sleepMinutes(night) < 5 * 60) return false;
  return minutesBetween(night.wake, hhmm) <= minutesBetween(bed, hhmm);
}

/** Whether your alter is in bed: the night you gave, or seven hours from your usual bedtime until you give one. */
export const isAsleep = (state, hhmm) => (state.reminders?.schedule ? inNight(state, hhmm) : inRange(hhmm, nightStart(state), shiftTime(nightStart(state), 7 * 60)));

/**
 * The reminder settings with new sleep times: the night screen goes on, and wind-down is 30 min before bed. A new bedtime
 * set by hand is where you want it, so it stops moving by itself.
 * `follow`: the times come from the nights in Apple Health and keep up with them; setting them by hand ends that.
 */
export const withSchedule = (settings, { bed, wake }, follow = false) => ({
  ...settings,
  nightOff: false,
  schedule: { ...(!follow && settings.schedule?.bed === bed ? settings.schedule : {}), bed, wake },
  scheduleFrom: follow ? 'health' : null,
  times: { ...settings.times, bed: shiftTime(bed, -30) },
});

/** Counted from noon, so 23:30 comes before 00:30. */
const fromNoon = (t) => minutesBetween('12:00', t);

/** Your usual times from the nights of the last two weeks (the middle one of each), or null with fewer than 4. `since`: only from that day on. */
export function usualSleep(state, now = new Date(), since = '') {
  const days = Array.from({ length: 14 }, (_, i) => dayKey(addDays(now, -i))).filter((d) => d >= since);
  const nights = days.map((d) => state.sleep?.[d]).filter(Boolean);
  if (nights.length < 4) return null;
  const middle = (times) => {
    const sorted = times.map(fromNoon).sort((a, b) => a - b);
    return roundQuarter(shiftTime('12:00', sorted[Math.floor((sorted.length - 1) / 2)]));
  };
  return { bed: middle(nights.map((n) => n.bed)), wake: middle(nights.map((n) => n.wake)) };
}

/** The settings kept up with your nights when they follow Apple Health. The same object when nothing changes. */
export function followNights(state) {
  const settings = state.reminders;
  const usual = settings?.scheduleFrom === 'health' && !settings.nightOff ? usualSleep(state) : null;
  if (!usual || (usual.bed === settings.schedule?.bed && usual.wake === settings.schedule?.wake)) return settings;
  return withSchedule(settings, usual, true);
}

/** Times to start from when asking for them. */
export const scheduleGuess = (state) => usualSleep(state) || { bed: nightStart(state), wake: shiftTime(nightStart(state), 8 * 60) };

// ---------- An earlier bedtime, a little at a time ----------

const STEP = 15; // minutes
const GOOD_NIGHTS = 3; // in a row, of the ones you logged
const SLACK = 15; // minutes past bedtime that still are on time
const FAR = 30; // minutes: closer than this you can just go to bed

/** Your real bedtime when it is far past `bed`, or null. */
export function realBedtime(state, bed, now = new Date(), since = '') {
  const usual = usualSleep(state, now, since)?.bed;
  const by = usual ? fromNoon(usual) - fromNoon(bed) : 0;
  return by >= FAR && by <= 6 * 60 ? usual : null;
}

/** The settings for the bedtime you want. Far from your real one it starts there, and comes nearer with every few good nights. */
export function towardsBedtime(state, { bed, wake }, now = new Date()) {
  const from = realBedtime(state, bed, now);
  const settings = { ...withSchedule(state.reminders, { bed: from ?? bed, wake }), nightOff: !!state.reminders.nightOff };
  return from ? { ...settings, schedule: { bed: from, wake, goal: bed, since: shiftDay(dayKey(now), 1) } } : settings;
}

/** The good nights in a row at the bedtime you are on, and the day of the last one logged. */
function goodNights(state) {
  const { bed, since } = state.reminders.schedule;
  const nights = Object.keys(state.sleep || {}).filter((d) => d >= since).sort();
  const run = nights.reduce((n, d) => (fromNoon(state.sleep[d].bed) - fromNoon(bed) <= SLACK ? n + 1 : 0), 0);
  return { run, last: nights[nights.length - 1] };
}

const nearer = ({ bed, goal }) => shiftTime(bed, -Math.min(STEP, minutesBetween(goal, bed)));

/** The settings after a night went in: enough good ones bring bedtime (and wind-down with it) nearer. The same object when nothing changes. */
export function stepBedtime(state) {
  const settings = state.reminders;
  const t = settings?.schedule;
  if (!t?.goal || t.goal === t.bed) return settings;
  const { run, last } = goodNights(state);
  if (run < GOOD_NIGHTS) return settings;
  const bed = nearer(t);
  const by = minutesBetween(bed, t.bed);
  const { times } = settings;
  return {
    ...settings,
    schedule: { ...t, bed, since: shiftDay(last, 1), moved: true },
    times: times?.bed ? { ...times, bed: shiftTime(times.bed, -by) } : times,
  };
}

/** Where you are on the way: { bed, next, goal, left (good nights until it moves), moved (from tonight) }, or null when there is no way to go. */
export function bedtimePath(state, day = dayKey()) {
  const t = state.reminders?.schedule;
  if (!t?.goal) return null;
  const moved = !!t.moved && t.since > day;
  return moved || t.goal !== t.bed ? { bed: t.bed, next: nearer(t), goal: t.goal, left: Math.max(1, GOOD_NIGHTS - goodNights(state).run), moved } : null;
}

/** You go to bed far later than you say: { from, goal } to offer the slow way there. Null once you said no, or with too few nights to tell. */
export function bedtimeOffer(state, now = new Date()) {
  const t = state.reminders?.schedule;
  const from = t && !t.fixed ? realBedtime(state, t.bed, now, t.since) : null;
  return from ? { from, goal: t.goal ?? t.bed } : null;
}

export const sleepMinutes = (entry) => (entry ? minutesBetween(entry.bed, entry.wake) : null);

/** The Review's sleep option for a number of minutes. */
export function sleepBucket(mins) {
  if (mins == null) return null;
  const h = mins / 60;
  if (h < 5) return 'lt5';
  if (h < 6) return '5-6';
  if (h < 7) return '6-7';
  if (h < 8) return '7-8';
  if (h < 9) return '8-9';
  return '9+';
}

/** Best guess for last night, so logging is usually a single tap. */
export function guessSleep(state, day = dayKey(), now = new Date()) {
  const yesterday = dayKey(addDays(now, -1));
  const lastBed = state.sleep?.[yesterday]?.bed;
  // The later of "Going to sleep" and the last time the app was open at night (you may have kept scrolling).
  const seen = [state.bedTaps?.[day], state.lateNights?.[day]].filter(Boolean);
  const night = seen.sort((x, y) => minutesBetween('12:00', y) - minutesBetween('12:00', x))[0];
  const bed = night || lastBed || nightStart(state);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  // Woke up roughly now, but never before you went to bed.
  let wake = fromMin(Math.floor(nowMin / 15) * 15);
  // Asked long after you usually get up: you were up already. After a very late night, 8 hours from bed.
  const usual = state.reminders?.schedule?.wake ?? usualSleep(state, now)?.wake;
  const since = usual ? minutesBetween(usual, wake) : 0;
  if (since > 2 * 60 && since < 12 * 60) {
    const up = minutesBetween(bed, usual) >= 5 * 60 ? usual : shiftTime(bed, 8 * 60);
    if (minutesBetween(bed, up) < minutesBetween(bed, wake)) wake = roundQuarter(up);
  }
  if (minutesBetween(bed, wake) < 60) wake = shiftTime(bed, 8 * 60);
  return { bed: roundQuarter(bed), wake };
}

/** Was last night a late one (in bed after 01:00, or the app was open then)? Returns the time or null. */
export function lateNight(state, day = dayKey()) {
  const bed = state.sleep?.[day]?.bed;
  const times = [state.lateNights?.[day], bed && inRange(bed, LATE_FROM, '07:00') ? bed : null].filter(Boolean);
  // The latest of the two (times here are all after midnight, so they sort as text).
  return times.sort().pop() || null;
}

/** A short verdict on the night, for the morning card. */
export function sleepVerdict(mins, target) {
  if (mins >= SLEEP_GOAL_MIN) return { tone: 'good', text: 'Good night. Your body had time to recover and grow.' };
  if (mins >= 6 * 60) return { tone: 'ok', text: `A bit short. Aim for bed by ${target} tonight.` };
  return {
    tone: 'low',
    text: `Short night. Train if it's a training day, but stop 1–2 reps earlier than usual. Bed by ${target}.`,
  };
}

