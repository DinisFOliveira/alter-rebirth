/** What a weigh-in says back when the scale jumps up (pure logic). */
import { shiftDay } from './dates';

/** Above the week's average by this much is water: as fat it would take about 7,000 kcal too many. */
const JUMP = 0.9;
const DAYS = 7;
const ENOUGH = 3;
const QUIET = 3;

/** The average of the week before `day`, or null with too few weigh-ins to compare with. */
function weekBefore(weights, day) {
  const list = Array.from({ length: DAYS }, (_, i) => weights?.[shiftDay(day, -1 - i)]).filter((kg) => kg != null);
  return list.length >= ENOUGH ? list.reduce((a, b) => a + b, 0) / list.length : null;
}

/** Is `kg` on `day` a jump, compared with the week before it? */
export function isJump(weights, day, kg) {
  const usual = weekBefore(weights, day);
  return usual != null && kg != null && kg - usual >= JUMP - 0.001;
}

/** One line for the toast after a weigh-in: a jump up is explained, once in a few days; anything else is only the number. */
export function weighLine(weights, day, kg) {
  const said = Array.from({ length: QUIET - 1 }, (_, i) => shiftDay(day, -1 - i)).some((d) => isJump(weights, d, weights?.[d]));
  return isJump(weights, day, kg) && !said ? `⚖️ ${kg.toFixed(1)} kg. A jump like this is mostly water and food` : `⚖️ ${kg.toFixed(1)} kg`;
}
