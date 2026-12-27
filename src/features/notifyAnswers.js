/**
 * The buttons on a reminder ("Did it", "In an hour", "Not today"), pressed without opening the app (pure logic). iOS starts no
 * JavaScript for them when the app is closed, so modules/alter-shortcuts does what can't wait and writes the answer down,
 * and the app reads it when it opens.
 */
import { dayKey, shiftDay } from './dates';
import { sameKey } from './sameHabit';
import { onlyTheApp } from './selfTicks';

/** The groups of buttons: iOS shows the group a notification names in `categoryIdentifier`. No ":" or "-" in the names. */
const did = (title) => ({ id: 'done', title });
const MORE = [{ id: 'later', title: 'In an hour' }, { id: 'skip', title: 'Not today' }];
export const BUTTONS = {
  habit: [did('✓ Did it'), ...MORE],
  both: [did('✓ Did both'), ...MORE],
  all: [did('✓ Did them all'), ...MORE],
  self: MORE, // only the app can know it is done
  last: [did('✓ Did it')], // the check at the end of the day has no later
  bed: [did('😴 Going to sleep')],
  haircut: [did('✂️ Done today')],
};

/** For a reminder about these habits: { category, habits (their names) }. `last`: on the check at the end of the day. */
export function habitButtons(list, last = false) {
  const habits = list.map((h) => h.name);
  if (list.some((h) => onlyTheApp(h.name))) return last ? {} : { category: 'self', habits };
  return { category: last ? 'last' : habits.length === 1 ? 'habit' : habits.length === 2 ? 'both' : 'all', habits };
}

const HOUR = 60 * 60 * 1000;
/** When "In an hour" comes back, in ms: before the day is over, or null when it nearly is. The iPhone does the same sum (NotificationAnswers.swift). */
export function laterAt(at) {
  const end = new Date(at).setHours(23, 55, 0, 0);
  return end - at < 5 * 60 * 1000 ? null : Math.min(at + HOUR, end);
}

const parse = (json) => {
  try {
    return JSON.parse(json) || {};
  } catch {
    return {};
  }
};

/** The answers that aren't a tick: { answers: [{ kind, at, habits, day }], ids }, oldest first. `taken`: ids to skip. */
export function readAnswers(list, taken = new Set()) {
  const all = (list || []).map(parse).filter((x) => x.id && !taken.has(x.id));
  return { answers: all.filter((x) => x.at > 0), ids: all.map((x) => x.id) };
}

const two = (n) => String(n).padStart(2, '0');

/** The state with them in it. "Going to sleep" pressed in the daytime was a tidy-up, not a bedtime. */
export function withAnswers(state, answers) {
  const out = {};
  for (const { kind, at, habits, day } of answers) {
    const when = new Date(at);
    if (kind === 'later' || kind === 'skip') {
      const today = dayKey(when);
      const ids = (habits || []).map((name) => state.habits.find((x) => sameKey(x.name) === sameKey(String(name)))?.id).filter(Boolean);
      // "Not today" on one of yesterday's says nothing about today.
      if (!ids.length || (kind === 'skip' && day && day !== today)) continue;
      const prefs = out.prefs || state.prefs || {};
      const word = prefs.promise?.day === today && ids.includes(prefs.promise.id) ? prefs.promise : null;
      if (kind === 'later') {
        const back = laterAt(at);
        // The time you gave moves with it.
        if (back && word && word.at <= at) out.prefs = { ...prefs, promise: { ...word, at: back } };
        else if (back) out.prefs = { ...prefs, later: [...(prefs.later || []).filter((x) => x.day === today && !x.ids.some((id) => ids.includes(id))), { at: back, day: today, ids }] };
      } else {
        const said = prefs.dropped?.day === today ? prefs.dropped.ids : [];
        out.prefs = { ...prefs, dropped: { day: today, ids: [...new Set([...said, ...ids])] }, ...(word ? { promise: null } : {}) };
      }
      continue;
    }
    const h = when.getHours();
    if (kind === 'bed' && (h >= 20 || h < 6)) {
      const wakes = h < 6 ? dayKey(when) : shiftDay(dayKey(when), 1);
      out.bedTaps = { ...(out.bedTaps || state.bedTaps), [wakes]: `${two(h)}:${two(when.getMinutes())}` };
    }
    if (kind === 'haircut' && dayKey(when) > (state.haircut || '')) out.haircut = dayKey(when);
  }
  return out;
}
