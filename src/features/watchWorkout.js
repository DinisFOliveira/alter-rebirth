/**
 * The same workout, seen from the wrist (pure logic). Apple's Workout app times it and measures the calories and the
 * heart; this app knows the sets and the weights. Once the watch saves its own in Apple Health, both become one:
 *   session.watch = { from, to, minutes (without the pauses), kcal?, bpm? }
 * Health only has a workout after it ends, so this never says that one is going on.
 */
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const SHORT = 5; // minutes: started by mistake
const BEFORE = 3 * HOUR; // typed in after the gym
const TYPED = 20 * MIN; // ticking it all afterwards takes less than doing it
const OPEN_FOR = 3 * HOUR;
const RECENT = 3 * HOUR;

const shared = (a, b) => Math.min(a.end, b.end) - Math.max(a.start, b.start);

/** Two apps can save the same workout: only the first of each stretch of time counts. */
const apart = (list) => list.reduce((kept, w) => (kept.some((k) => shared(k, w) > (w.end - w.start) / 2) ? kept : [...kept, w]), []);

/**
 * What the watch measured of a session, or null. `workouts` are the strength ones in Health, oldest first:
 * [{ start, end, minutes, kcal, bpm }]. All that ran at the same time. If it was only typed in afterwards, the last
 * one before it.
 */
export function watchOf(session, workouts, now = Date.now()) {
  if (!session?.startedAt) return null;
  const last = session.lastAt || session.startedAt;
  // One left open isn't still going hours after its last set.
  const until = session.finished ? Math.max(session.finishedAt || 0, last) : Math.min(now, last + OPEN_FOR);
  const own = { start: session.startedAt, end: Math.max(session.startedAt + 1, until) };
  const real = apart(workouts.filter((w) => w.minutes >= SHORT));
  const during = real.filter((w) => shared(own, w) > 0);
  const typed = session.finished && last - session.startedAt < TYPED;
  const before = typed ? real.filter((w) => w.end <= own.start && own.start - w.end <= BEFORE).slice(-1) : [];
  const mine = during.length ? during : before;
  if (!mine.length) return null;
  const sum = (key) => mine.reduce((n, w) => n + (w[key] || 0), 0);
  const heart = mine.filter((w) => w.bpm > 0);
  const kcal = Math.round(sum('kcal'));
  const bpm = Math.round(heart.reduce((n, w) => n + w.bpm * w.minutes, 0) / (heart.reduce((n, w) => n + w.minutes, 0) || 1));
  return { from: mine[0].start, to: Math.max(...mine.map((w) => w.end)), minutes: Math.round(sum('minutes')), ...(kcal > 0 ? { kcal } : {}), ...(bpm > 0 ? { bpm } : {}) };
}

/** The training with what the watch measured in the sessions of `days`. The very same object when nothing is new. */
export function withWatch(training, workouts, days, now = Date.now()) {
  const fresh = {};
  for (const day of workouts.length ? days : []) {
    const session = training?.sessions?.[day];
    const watch = watchOf(session, workouts, now);
    if (watch && JSON.stringify(watch) !== JSON.stringify(session.watch)) fresh[day] = { ...session, watch };
  }
  return Object.keys(fresh).length ? { ...training, sessions: { ...training.sessions, ...fresh } } : training;
}

/** When the watch ended the session, or null: not one it did before this began (see BEFORE). */
export const watchEnd = (session) => (session?.watch && session.watch.to > session.startedAt + SHORT * MIN ? session.watch.to : null);

/** "430 kcal · 128 bpm", or '' when the watch measured neither. */
export const watchText = ({ kcal, bpm }) => [kcal && `${kcal} kcal`, bpm && `${bpm} bpm`].filter(Boolean).join(' · ');

/** Whether a workout the watch started at `at` still opens one here: just now, and with none on that day yet. */
export const opensWorkout = (training, day, at, now = Date.now()) => at > 0 && at <= now && now - at < RECENT && !training?.sessions?.[day];
