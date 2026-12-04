/**
 * Ready-made habits people can add in one tap, grouped by area.
 * Each habit is [name, emoji, stat].
 */
export const HABIT_GROUPS = [
  {
    key: 'body',
    title: 'Body',
    emoji: '💪',
    habits: [
      ['Gym for 1 hour', '🏋️', 'body'],
      ['Walk 10,000 steps', '🚶', 'body'],
      ['Stretch 5 min', '🤸', 'body'],
      ['Drink 3L of water', '💧', 'body'],
      ['Hit my macros', '🍎', 'body'],
      ['Take creatine', '🥤', 'body'],
      ['Take vitamins', '💊', 'body'],
      ['Progress photo', '📸', 'discipline'],
    ],
  },
  {
    key: 'mind',
    title: 'Mind & spirit',
    emoji: '🧘',
    habits: [
      ['Meditate 10 min', '🧘', 'spirit'],
      ['Write in journal', '📓', 'spirit'],
      ['Read for 20 min', '📖', 'mind'],
      ['Learn a language 30 min', '🗣️', 'mind'],
      ['Morning sunlight', '☀️', 'spirit'],
      ['Sleep 7+ hours', '😴', 'body'],
    ],
  },
  {
    key: 'care',
    title: 'Self-care',
    emoji: '🚿',
    habits: [
      ['Morning skincare', '🧴', 'discipline'],
      ['Night skincare', '🌙', 'discipline'],
      ['Brush your teeth', '🪥', 'body'],
      ['Floss your teeth', '🦷', 'body'],
      ['Shower', '🚿', 'body'],
      ['Hair care', '💇', 'discipline'],
    ],
  },
  {
    key: 'routine',
    title: 'Routine',
    emoji: '📋',
    habits: [
      ['Keep my sleep schedule', '🛏️', 'discipline'],
      ['Tidy up 10 min', '🧹', 'discipline'],
      ['Do my #1 priority', '⭐', 'discipline'],
      ['Plan tomorrow', '📋', 'mind'],
    ],
  },
];

/** Lower-cased names, for "already added" checks. */
export const nameKey = (name) => name.trim().toLowerCase();
