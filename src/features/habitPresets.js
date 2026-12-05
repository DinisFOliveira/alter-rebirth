/**
 * Ready-made habits people can add in one tap, grouped by area.
 * Each habit is [name, emoji, stat] or [name, emoji, stat, 'week'] for a habit done once a week.
 * `since` is the preset version that added the group:
 * existing users get a group added once when the version goes up (see store.js migrate).
 */
export const PRESETS_VERSION = 5; // v5: a clean start, habits are picked from the suggestions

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
    // The panel names the area each plan habit belongs to (keys of the groups below).
    areas: { [PLAN_HABITS.weighIn]: 'body', [PLAN_HABITS.logFood]: 'food', [PLAN_HABITS.protein]: 'food' },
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
  // Presets v4: every habit from the 1000 ideas (IDEIAS.md).
  {
    key: 'sleep',
    since: 4,
    title: 'Sleep & mornings',
    emoji: '🌙',
    habits: [
      ['No phone in bed', '📵', 'discipline'],
      ['Phone charges outside the bedroom', '🔌', 'discipline'],
      ['No screens 30 min before bed', '📴', 'discipline'],
      ['No phone in the first hour', '🌅', 'discipline'],
      ['No caffeine after 15:00', '☕', 'body'],
      ['Brain dump before bed', '🗒️', 'mind'],
      ['Dark, cool bedroom', '🌡️', 'body'],
    ],
  },
  {
    key: 'mood',
    since: 4,
    title: 'Mood & mind',
    emoji: '💙',
    habits: [
      ['Three good things today', '🙏', 'spirit'],
      ['Talked to someone today', '💬', 'spirit'],
      ['One kind gesture', '🤝', 'spirit'],
      ['Breathe 2 min', '🌬️', 'spirit'],
      ['10 min outside', '🌳', 'spirit'],
      ['Free writing 5 min', '✍️', 'mind'],
      ['Write down a win', '🏅', 'spirit'],
      ['Cold shower', '🥶', 'discipline'],
    ],
  },
  {
    key: 'food',
    since: 4,
    title: 'Food',
    emoji: '🥦',
    habits: [
      ['Eat breakfast', '🍳', 'body'],
      ['5 portions of fruit & veg', '🥦', 'body'],
      ['Protein in every meal', '🍗', 'body'],
      ['Protein snack before bed', '🥛', 'body'],
      ['No fast food', '🍟', 'discipline'],
      ['Meal prep', '🥡', 'discipline', 'week'],
    ],
  },
  {
    key: 'looks',
    since: 4,
    title: 'Looks',
    emoji: '✨',
    habits: [
      ['Sunscreen', '🌞', 'body'],
      ['Shave / beard care', '🪒', 'discipline'],
      ['Posture check', '🧍', 'body'],
      ['Neck & shoulder mobility', '🙆', 'body'],
      ['Wash gym clothes right away', '🧺', 'discipline'],
      ["Lay out tomorrow's clothes", '👔', 'discipline'],
      ['Nails & hands care', '💅', 'discipline', 'week'],
      ['Clean my sneakers', '👟', 'discipline', 'week'],
      ['Sunday self-care reset', '🛁', 'discipline', 'week'],
    ],
  },
  {
    key: 'focus',
    since: 4,
    title: 'Focus & study',
    emoji: '🎯',
    habits: [
      ['Hardest task first', '🐸', 'discipline'],
      ['Write my 3 priorities', '🔝', 'mind'],
      ['90 min deep work', '🎧', 'mind'],
      ['Study 1 hour', '📚', 'mind'],
      ['Practise an instrument', '🎸', 'mind'],
      ['Write 300 words', '✏️', 'mind'],
      ['2-minute tasks cleared', '⏱️', 'discipline'],
      ['Weekly review', '🗂️', 'mind', 'week'],
      ['Plan the week', '🗓️', 'mind', 'week'],
    ],
  },
  {
    key: 'people',
    since: 4,
    title: 'People',
    emoji: '👥',
    habits: [
      ['Reply to friends the same day', '📱', 'spirit'],
      ['Phone away when with people', '🙅', 'spirit'],
      ['Call my family', '☎️', 'spirit', 'week'],
      ['Go out with friends', '🍻', 'spirit', 'week'],
      ['Family time', '👨‍👩‍👦', 'spirit', 'week'],
      ['Send a thank-you message', '💌', 'spirit', 'week'],
      ['Call a friend instead of texting', '📞', 'spirit', 'week'],
      ['Invite someone to do something', '🙋', 'spirit', 'week'],
    ],
  },
  {
    key: 'phone',
    since: 4,
    title: 'Less phone',
    emoji: '📵',
    habits: [
      ['Screen time under 2 hours', '📊', 'discipline'],
      ['No Instagram or TikTok', '🚫', 'discipline'],
    ],
  },
];

/** Lower-cased names, for "already added" checks. */
export const nameKey = (name) => name.trim().toLowerCase();
