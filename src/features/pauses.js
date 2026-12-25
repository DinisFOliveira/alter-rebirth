/**
 * A habit turned off for a while (pure logic): state.pauses = { habitId: [{ from, to }] }, both days in it, and it comes back
 * by itself. On those days it isn't asked for: it isn't in the lists, it doesn't decide the day (see coreFor in program.js),
 * its streak only waits and nothing reminds you of it. Done anyway, it counts as always.
 */
import { shiftDay } from './dates';

export const PAUSE_DAYS = 7;
/** Longer than this it is no pause: it's a habit you don't want. */
export const MAX_PAUSE = 60;

const covers = (p, day) => day >= p.from && day <= p.to;

/** The pause a day is in, or null. */
export const pauseOn = (state, id, day) => (state.pauses?.[id] || []).find((p) => covers(p, day)) ?? null;
export const isPaused = (state, id, day) => !!pauseOn(state, id, day);

/** The habits a day has: all of them but the ones that are off. */
export const habitsOn = (state, day) => (state.pauses ? state.habits.filter((h) => !isPaused(state, h.id, day)) : state.habits);

/** state.pauses with this habit off from today on, or for that much longer when it is off already. */
export function withPause(state, id, today, days = PAUSE_DAYS) {
  const all = state.pauses || {};
  const now = pauseOn(state, id, today);
  const from = now?.from ?? today;
  const wanted = now ? shiftDay(now.to, days) : shiftDay(today, days - 1);
  const last = shiftDay(from, MAX_PAUSE - 1);
  return { ...all, [id]: [...(all[id] || []).filter((p) => p.to < from), { from, to: wanted > last ? last : wanted }] };
}

/** state.pauses with it back from today on. The days gone by stay off. */
export function withoutPause(state, id, today) {
  const { [id]: mine, ...others } = state.pauses || {};
  if (!mine) return state.pauses || {};
  const kept = mine.filter((p) => p.from < today).map((p) => (p.to < today ? p : { ...p, to: shiftDay(today, -1) }));
  return kept.length ? { ...others, [id]: kept } : others;
}
