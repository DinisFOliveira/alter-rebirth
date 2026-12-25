/** What a day of the calendar says when you tap it (pure logic). */
import { parseDay } from './dates';
import { isPaused } from './pauses';
import { coreFor, coreIdsOn } from './program';

const NAMED = 2;

/** "Thu 3 December". */
export const dayTitle = (day) => parseDay(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' }).replace(',', '');

/** What was missing, in one line. `status` is the day's (dayStatus in PerfectDays.js). */
export function dayLine(state, day, status) {
  if (status === 'rest') return 'A rough day. Nothing was lost';
  if (status === 'away') return 'Time off, not counted';
  if (status === 'first') return 'The day you started';
  if (status === 'before') return 'Not counted';
  const ids = coreFor(state, day);
  const done = state.completions[day] || [];
  const left = ids.filter((id) => !done.includes(id));
  // On a day you changed them, the old core habits make it perfect too.
  if (status === 'perfect') return ids.length > 1 && !left.length ? `Perfect, all ${ids.length} done` : 'Perfect';
  if (!ids.length) return coreIdsOn(state, day).some((id) => isPaused(state, id, day)) ? 'Your core habits were off' : 'No core habits yet';
  if (left.length === ids.length && ids.length > NAMED) return `None of the ${ids.length} done`;
  const names = left.map((id) => state.habits.find((h) => h.id === id)?.name).filter(Boolean);
  // Deleted since then, or too many for one line.
  if (!names.length || left.length > NAMED) return `${ids.length - left.length} of ${ids.length} done`;
  return `${status === 'open' ? 'Still to do' : 'Missing'}: ${names.join(' and ')}`;
}
