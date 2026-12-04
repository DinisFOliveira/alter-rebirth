/**
 * The daily Review: a tap-only look back on the day.
 * Entries live in state.journal['YYYY-MM-DD'] so older journal entries keep counting.
 *
 * Entry shape:
 * { reviewed: true, mood, energy, focus: 1-5, sleep, screen: option key,
 *   time: [], wins: [], struggles: [] (option keys), focusHabit: habit id }
 */

export const REVIEW_XP = 15;

export const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
export const MOOD_LABELS = ['very low', 'low', 'okay', 'good', 'great'];

export const ENERGY = ['😩', '🥱', '🙂', '💪', '⚡'];
export const ENERGY_LABELS = ['drained', 'tired', 'normal', 'energized', 'on fire'];

export const FOCUS = ['🌀', '😶', '🙂', '🎯', '🔥'];
export const FOCUS_LABELS = ['scattered', 'distracted', 'okay', 'focused', 'locked in'];

export const SLEEP = [
  { key: 'lt5', label: '< 5h' },
  { key: '5-6', label: '5–6h' },
  { key: '6-7', label: '6–7h' },
  { key: '7-8', label: '7–8h' },
  { key: '8-9', label: '8–9h' },
  { key: '9+', label: '9h +' },
];

export const SCREEN = [
  { key: 'lt1', label: '< 1h' },
  { key: '1-2', label: '1–2h' },
  { key: '2-4', label: '2–4h' },
  { key: '4-6', label: '4–6h' },
  { key: '6+', label: '6h +' },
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

export const STRUGGLES = [
  { key: 'procrastinated', label: '⏳ Procrastinated' },
  { key: 'phone', label: '📱 Too much phone' },
  { key: 'sleep', label: '😴 Poor sleep' },
  { key: 'stress', label: '😣 Stress' },
  { key: 'energy', label: '😩 Low energy' },
  { key: 'food', label: '🍟 Bad food' },
  { key: 'none', label: '✨ Nothing, great day' },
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
  const msLeft = start.getTime() + 24 * 60 * 60 * 1000 - now.getTime();
  const minsLeft = Math.max(0, Math.floor(msLeft / 60000));
  return {
    pct: 1 - msLeft / (24 * 60 * 60 * 1000),
    hoursLeft: Math.floor(minsLeft / 60),
    minsLeft: minsLeft % 60,
  };
}
