/**
 * The daily Review: a tap-only look back on the day.
 * Entries live in state.journal['YYYY-MM-DD'] so older journal entries keep counting.
 *
 * Entry shape:
 * { reviewed: true, mood, energy: 1-5, sleep: option key, time: [], wins: [] (option keys),
 *   improve, upset: optional text, focusHabit: habit id }
 */
import { addDays, dayKey, parseDay } from './dates';

export const REVIEW_XP = 15;

/** Until this hour the night still belongs to the day before. */
export const NIGHT_ENDS = 5;

/** Up after midnight with yesterday not reviewed: that is the day a review is about. Its day, or null. */
export function lateReview(state, now) {
  if (now.getHours() >= NIGHT_ENDS) return null;
  const yesterday = dayKey(addDays(now, -1));
  return yesterday >= (state.program?.judgeFrom ?? dayKey(now)) && !isReviewed(state.journal[yesterday]) ? yesterday : null;
}

export const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
export const MOOD_LABELS = ['very low', 'low', 'okay', 'good', 'great'];
export const MOOD_COLORS = ['#8C2F45', '#C0603A', '#C9A83A', '#6DB35A', '#2BD9A6'];

export const ENERGY = ['😩', '🥱', '🙂', '💪', '⚡'];
export const ENERGY_LABELS = ['drained', 'tired', 'normal', 'energized', 'on fire'];

export const SLEEP = [
  { key: 'lt5', label: '< 5h' },
  { key: '5-6', label: '5–6h' },
  { key: '6-7', label: '6–7h' },
  { key: '7-8', label: '7–8h' },
  { key: '8-9', label: '8–9h' },
  { key: '9+', label: '9h +' },
];

export const TIME = [
  { key: 'work', label: '💼 Work' },
  { key: 'study', label: '📚 Study' },
  { key: 'exercise', label: '🏃 Exercise' },
  { key: 'people', label: '👥 Friends & family' },
  { key: 'outdoors', label: '🌳 Outdoors' },
  { key: 'creative', label: '🎨 Creating' },
  { key: 'chores', label: '🧹 Chores' },
  { key: 'rest', label: '🛋️ Rest' },
  { key: 'social', label: '📱 Social media' },
  { key: 'gaming', label: '🎮 Gaming' },
  { key: 'tv', label: '📺 TV & videos' },
];

export const WINS = [
  { key: 'promise', label: '🤝 Kept a promise to myself' },
  { key: 'learned', label: '💡 Learned something' },
  { key: 'moved', label: '🏃 Moved my body' },
  { key: 'ate', label: '🥗 Ate well' },
  { key: 'water', label: '💧 Drank enough water' },
  { key: 'offline', label: '📵 Stayed off my phone' },
  { key: 'helped', label: '🤗 Helped someone' },
  { key: 'grateful', label: '🙏 Felt grateful' },
];

/** True when a day's entry earns review XP: a saved review, or an old journal entry with text. */
export function isReviewed(entry) {
  return !!(entry && (entry.reviewed || (entry.text && entry.text.trim())));
}

export function labelFor(options, key) {
  return options.find((o) => o.key === key)?.label ?? '';
}

/** How much of today has passed, and the time left until midnight. */
export function dayProgress(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // The next midnight, not 24 hours on: when the clock changes a day has 23 or 25.
  const end = addDays(start, 1);
  const msLeft = end - now;
  const minsLeft = Math.max(0, Math.floor(msLeft / 60000));
  return {
    pct: 1 - msLeft / (end - start),
    hoursLeft: Math.floor(minsLeft / 60),
    minsLeft: minsLeft % 60,
  };
}

/** Days reviewed in a row, ending with `day`. */
export function reviewRun(journal, day) {
  let run = 0;
  while (isReviewed(journal[dayKey(addDays(parseDay(day), -run))])) run += 1;
  return run;
}
