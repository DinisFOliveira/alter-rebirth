/**
 * The button on a reminder ("Did it"), pressed without opening the app (pure logic). iOS starts no JavaScript for it when
 * the app is closed, so modules/alter-shortcuts writes the answer down and the app reads it when it opens.
 */
import { dayKey, shiftDay } from './dates';
import { onlyTheApp } from './selfTicks';

/** The groups of buttons: iOS shows the group a notification names in `categoryIdentifier`. No ":" or "-" in the names. */
export const DONE = 'done';
export const BUTTONS = { habit: '✓ Did it', bed: '😴 Going to sleep', haircut: '✂️ Done today' };

/** For a habit's reminder: { category, habit }, or nothing for one that only the app can tick. */
export const habitButton = (habit) => (habit && !onlyTheApp(habit.name) ? { category: 'habit', habit: habit.name } : {});

const parse = (json) => {
  try {
    return JSON.parse(json) || {};
  } catch {
    return {};
  }
};

/** The answers that aren't a habit: { answers: [{ kind, at }], ids }, oldest first. `taken`: ids to skip. */
export function readAnswers(list, taken = new Set()) {
  const all = (list || []).map(parse).filter((x) => x.id && !taken.has(x.id));
  return { answers: all.filter((x) => x.at > 0), ids: all.map((x) => x.id) };
}

const two = (n) => String(n).padStart(2, '0');

/** The state with them in it. "Going to sleep" pressed in the daytime was a tidy-up, not a bedtime. */
export function withAnswers(state, answers) {
  const out = {};
  for (const { kind, at } of answers) {
    const when = new Date(at);
    const h = when.getHours();
    if (kind === 'bed' && (h >= 20 || h < 6)) {
      const wakes = h < 6 ? dayKey(when) : shiftDay(dayKey(when), 1);
      out.bedTaps = { ...(out.bedTaps || state.bedTaps), [wakes]: `${two(h)}:${two(when.getMinutes())}` };
    }
    if (kind === 'haircut' && dayKey(when) > (state.haircut || '')) out.haircut = dayKey(when);
  }
  return out;
}
