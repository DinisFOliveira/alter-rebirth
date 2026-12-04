/**
 * Ready-made habits people can add in one tap, grouped by area.
 * Each habit is [name, emoji, stat]. `since` is the preset version that added the group:
 * existing users get a group added once when the version goes up (see store.js migrate).
 */
export const PRESETS_VERSION = 3;

/**
 * Habits done in parts (morning and night): each part is one tap, and the habit counts as done
 * once every part is done.
 */
export const HABIT_PARTS = {
  skincare: [
    { key: 'am', label: '☀️ AM' },
    { key: 'pm', label: '🌙 PM' },
  ],
};
export const SKINCARE = 'Skincare';

/** Habits the app ticks for you: logging numbers on the Today plan card, or finishing a workout on Train. */
export const PLAN_HABITS = {
  gym: 'Gym for 1 hour',
  weighIn: 'Weigh in (fasted)',
  logFood: 'Log my food',
  protein: 'Hit my protein',
};

/** Core habits for a fresh install: a day is "perfect" when all of these are done. */
export const DEFAULT_CORE = [PLAN_HABITS.weighIn, PLAN_HABITS.logFood, PLAN_HABITS.protein, 'Take creatine'];

export const HABIT_GROUPS = [
  {
    key: 'plan',
    title: 'Year plan',
    emoji: '⚖️',
    since: 2,
    habits: [
      [PLAN_HABITS.weighIn, '⚖️', 'discipline'],
      [PLAN_HABITS.logFood, '📝', 'discipline'],
      [PLAN_HABITS.protein, '🥩', 'body'],
    ],
  },
  {
    key: 'body',
    since: 1,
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
    since: 1,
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
    since: 1,
    title: 'Self-care',
    emoji: '🚿',
    habits: [
      ['Skincare', '🧴', 'discipline'],
      ['Brush your teeth', '🪥', 'body'],
      ['Floss your teeth', '🦷', 'body'],
      ['Shower', '🚿', 'body'],
      ['Hair care', '💇', 'discipline'],
    ],
  },
  {
    key: 'routine',
    since: 1,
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
