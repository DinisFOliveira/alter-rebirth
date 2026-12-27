/**
 * Ready-made habits people can add in one tap, grouped by area.
 * Each habit is [name, emoji, stat, options]:
 * - per: 'week' for a habit done once a week;
 * - when: the part of the day it belongs to on Today ('morning' or 'evening'; without it, 'day');
 * - note: how much or until when, shown in the suggestions so the name itself stays short;
 * - timed: it can have a countdown, though it doesn't come with one (`min`: it does, of that many minutes);
 * - was: its names in older versions, so habits, backups and plan codes that use them still match.
 */
export const PRESETS_VERSION = 7; // v5: a clean start, habits are picked from the suggestions. v6: shorter names. v7: goals apart from names

/**
 * Habits done in parts (morning and night): each part is one tap in its own part of the day, and the
 * habit counts as done once every part is done.
 */
export const HABIT_PARTS = {
  skincare: [
    { key: 'am', label: 'morning', when: 'morning' },
    { key: 'pm', label: 'night', when: 'evening' },
  ],
};
export const SKINCARE = 'Skincare';

/** Habits the app ticks for you: logging numbers on the Today plan card, or finishing a workout on Train. */
export const PLAN_HABITS = {
  gym: 'Gym',
  weighIn: 'Weigh in',
  logFood: 'Log food',
  protein: 'Protein',
};
/** Ticked by a logged night (or a review) as long as its goal, see habitGoals.js. */
export const SLEEP_HABIT = 'Sleep';
export const STEPS_HABIT = 'Steps';
export const WATER_HABIT = 'Water';
/** Tick themselves too, but you can also do them without the app (see selfTicks.js). */
export const BREAKFAST_HABIT = 'Breakfast';
export const PLAN_TOMORROW_HABIT = 'Plan tomorrow';
export const WEEK_REVIEW_HABIT = 'Weekly review';
export const PHOTO_HABIT = 'Progress photo';
export const FOCUS_HABITS = ['Study', 'Deep work'];

/** Ticked when the day's food reaches its targets. */
export const MACROS_HABIT = 'Macros';
/** Ticked by the evening review: by what you write, and by the wins you pick. */
export const REVIEW_HABITS = { journal: 'Journal', win: 'Daily win', three: '3 good things' };

/** Core habits for a fresh install: a day is "perfect" when all of these are done. */
export const DEFAULT_CORE = [PLAN_HABITS.weighIn, PLAN_HABITS.logFood, PLAN_HABITS.protein, 'Creatine'];

/**
 * What the app suggests, by area. One belongs here when it comes back at its own pace (not "when it is dirty"), has a clear
 * yes or no at the end of the day, and most people would not do it anyway.
 */
export const HABIT_GROUPS = [
  {
    key: 'plan',
    title: 'Weight goal',
    emoji: '⚖️',
    habits: [
      [PLAN_HABITS.weighIn, '⚖️', 'discipline', { when: 'morning', note: 'before eating', was: 'Weigh in (fasted)' }],
      [PLAN_HABITS.logFood, '📝', 'discipline', { was: 'Log my food' }],
      [PLAN_HABITS.protein, '🥩', 'body', { note: "reach the day's target", was: 'Hit my protein' }],
    ],
    // The panel names the area each plan habit belongs to (keys of the groups below).
    areas: { [PLAN_HABITS.weighIn]: 'body', [PLAN_HABITS.logFood]: 'food', [PLAN_HABITS.protein]: 'food' },
  },
  {
    key: 'body',
    title: 'Body',
    emoji: '💪',
    habits: [
      [PLAN_HABITS.gym, '🏋️', 'body', { was: 'Gym for 1 hour' }],
      ['Cardio', '🏃', 'body', { min: 20, note: '20 min' }],
      [STEPS_HABIT, '🚶', 'body', { note: '10,000 a day', was: ['10,000 steps', 'Walk 10,000 steps'] }],
      ['Stretch', '🤸', 'body', { min: 5, note: '5 min', was: 'Stretch 5 min' }],
      ['Sport', '⚽', 'body', { per: 'week', note: 'any you like' }],
      ['Creatine', '🥤', 'body', { when: 'morning', was: 'Take creatine' }],
      ['Vitamins', '💊', 'body', { when: 'morning', was: 'Take vitamins' }],
      ['Omega-3', '🐟', 'body', { when: 'morning' }],
      ['Cold shower', '🥶', 'discipline', { timed: true, when: 'morning' }],
      [PHOTO_HABIT, '📸', 'discipline', { per: 'week' }],
    ],
  },
  {
    key: 'food',
    title: 'Food',
    emoji: '🥦',
    habits: [
      [WATER_HABIT, '💧', 'body', { note: 'a goal for your weight', was: ['3L of water', 'Drink 3L of water'] }],
      [MACROS_HABIT, '🍎', 'body', { note: "reach the day's targets", was: 'Hit my macros' }],
      [BREAKFAST_HABIT, '🍳', 'body', { when: 'morning', was: 'Eat breakfast' }],
      ['Fruit & veg', '🥦', 'body', { note: '5 portions', was: '5 portions of fruit & veg' }],
      ['No fast food', '🍟', 'discipline'],
      ['No sugary drinks', '🧃', 'discipline'],
      ['Meal prep', '🥡', 'discipline', { timed: true, per: 'week' }],
      ['New recipe', '🍲', 'mind', { per: 'week' }],
    ],
  },
  {
    key: 'mind',
    title: 'Mind',
    emoji: '🧘',
    habits: [
      ['Read', '📖', 'mind', { min: 20, when: 'evening', note: '20 min', was: 'Read for 20 min' }],
      ['Language', '🗣️', 'mind', { min: 30, note: '30 min', was: 'Learn a language 30 min' }],
      ['Meditate', '🧘', 'spirit', { min: 10, when: 'morning', note: '10 min', was: 'Meditate 10 min' }],
      [REVIEW_HABITS.journal, '📓', 'spirit', { timed: true, when: 'evening', was: 'Write in journal' }],
      [REVIEW_HABITS.three, '🙏', 'spirit', { when: 'evening', note: 'from today', was: 'Three good things today' }],
      ['Hobby time', '🎨', 'mind', { min: 30, note: '30 min' }],
      ['Instrument', '🎸', 'mind', { timed: true, was: 'Practise an instrument' }],
      ['Get outside', '🌳', 'spirit', { min: 10, note: '10 min', was: '10 min outside' }],
    ],
  },
  {
    key: 'focus',
    title: 'Focus & study',
    emoji: '🎯',
    habits: [
      ['#1 priority', '⭐', 'discipline', { timed: true, was: 'Do my #1 priority' }],
      ['Deep work', '🎧', 'mind', { min: 90, note: '90 min', was: '90 min deep work' }],
      ['Study', '📚', 'mind', { min: 60, note: '1 hour', was: 'Study 1 hour' }],
      ['Side project', '💻', 'mind', { min: 30, note: '30 min' }],
      ['Course', '💡', 'mind', { min: 20, note: '20 min' }],
      [WEEK_REVIEW_HABIT, '🗂️', 'mind', { per: 'week' }],
    ],
  },
  {
    key: 'sleep',
    title: 'Sleep & phone',
    emoji: '🌙',
    habits: [
      [SLEEP_HABIT, '😴', 'body', { when: 'morning', note: '7 hours', was: ['Sleep 7+ h', 'Sleep 7+ hours'] }],
      ['Sleep schedule', '🛏️', 'discipline', { when: 'evening', note: 'in bed on time', was: 'Keep my sleep schedule' }],
      ['No phone in bed', '📵', 'discipline', { when: 'evening' }],
      ['Phone-free morning', '🌅', 'discipline', { when: 'morning', note: 'the first hour', was: 'No phone in the first hour' }],
      ['Low screen time', '📊', 'discipline', { note: 'under 2 hours', was: 'Screen time under 2 hours' }],
      ['Morning sunlight', '☀️', 'spirit', { timed: true, when: 'morning' }],
      ['No late caffeine', '☕', 'body', { note: 'none after 15:00', was: 'No caffeine after 15:00' }],
    ],
  },
  {
    key: 'care',
    title: 'Care & home',
    emoji: '✨',
    habits: [
      [SKINCARE, '🧴', 'discipline', { note: 'morning and night' }],
      ['Sunscreen', '🌞', 'body', { when: 'morning' }],
      ['Floss', '🦷', 'body', { when: 'evening', was: 'Floss your teeth' }],
      ['Make the bed', '🛌', 'discipline', { when: 'morning' }],
      ['Tidy up', '🧹', 'discipline', { min: 10, when: 'evening', note: '10 min', was: 'Tidy up 10 min' }],
      [PLAN_TOMORROW_HABIT, '📋', 'mind', { when: 'evening' }],
    ],
  },
  {
    key: 'people',
    title: 'People',
    emoji: '👥',
    habits: [
      ['Call family', '☎️', 'spirit', { per: 'week', was: 'Call my family' }],
      ['See friends', '🍻', 'spirit', { per: 'week', was: 'Go out with friends' }],
      ['Family time', '👨‍👩‍👦', 'spirit', { per: 'week' }],
    ],
  },
];

/** Suggested once and no longer. Whoever has one keeps it, with its icon, its time of the day and its old names. */
const RETIRED = [
  ['Brush teeth', '🪥', 'body', { timed: true, when: 'morning', was: 'Brush your teeth' }],
  ['Shower', '🚿', 'body', { when: 'morning' }],
  ['Hair care', '💇', 'discipline', { when: 'morning' }],
  ['Laundry', '👕', 'discipline', { per: 'week' }],
  ['Change the sheets', '🧼', 'discipline', { per: 'week' }],
  ['Phone out of the room', '🔌', 'discipline', { when: 'evening', note: 'charge it elsewhere', was: 'Phone charges outside the bedroom' }],
  ['No late screens', '📴', 'discipline', { when: 'evening', note: '30 min before bed', was: 'No screens 30 min before bed' }],
  ['Brain dump', '🗒️', 'mind', { timed: true, when: 'evening', note: 'before bed', was: 'Brain dump before bed' }],
  ['Dark, cool room', '🌡️', 'body', { when: 'evening', was: 'Dark, cool bedroom' }],
  ['Talk to someone', '💬', 'spirit', { was: 'Talked to someone today' }],
  ['Kind gesture', '🤝', 'spirit', { was: 'One kind gesture' }],
  ['Breathe', '🌬️', 'spirit', { min: 2, note: '2 min', was: 'Breathe 2 min' }],
  ['Free writing', '✍️', 'mind', { min: 5, note: '5 min', was: 'Free writing 5 min' }],
  [REVIEW_HABITS.win, '🏅', 'spirit', { when: 'evening', note: 'write one down', was: 'Write down a win' }],
  ['Protein every meal', '🍗', 'body', { was: 'Protein in every meal' }],
  ['Bedtime protein', '🥛', 'body', { when: 'evening', was: 'Protein snack before bed' }],
  ['Groceries', '🛒', 'discipline', { per: 'week' }],
  ['Shave / beard', '🪒', 'discipline', { when: 'morning', was: 'Shave / beard care' }],
  ['Posture check', '🧍', 'body'],
  ['Neck & shoulders', '🙆', 'body', { timed: true, note: 'mobility', was: 'Neck & shoulder mobility' }],
  ['Wash gym clothes', '🧺', 'discipline', { note: 'right away', was: 'Wash gym clothes right away' }],
  ['Lay out clothes', '👔', 'discipline', { when: 'evening', note: 'for tomorrow', was: "Lay out tomorrow's clothes" }],
  ['Nails & hands', '💅', 'discipline', { per: 'week', was: 'Nails & hands care' }],
  ['Clean sneakers', '👟', 'discipline', { per: 'week', was: 'Clean my sneakers' }],
  ['Sunday reset', '🛁', 'discipline', { per: 'week', note: 'self-care', was: 'Sunday self-care reset' }],
  ['Hardest task first', '🐸', 'discipline', { timed: true, when: 'morning' }],
  ['3 priorities', '🔝', 'mind', { when: 'morning', note: 'write them down', was: 'Write my 3 priorities' }],
  ['Write', '✏️', 'mind', { timed: true, note: '300 words', was: 'Write 300 words' }],
  ['Quick tasks', '⏱️', 'discipline', { note: 'clear the 2-minute ones', was: '2-minute tasks cleared' }],
  ['Plan the week', '🗓️', 'mind', { per: 'week' }],
  ['Reply to friends', '📱', 'spirit', { note: 'the same day', was: 'Reply to friends the same day' }],
  ['Be present', '🙅', 'spirit', { note: 'phone away when with people', was: 'Phone away when with people' }],
  ['Thank someone', '💌', 'spirit', { per: 'week', note: 'send a message', was: 'Send a thank-you message' }],
  ['Call a friend', '📞', 'spirit', { per: 'week', note: 'instead of texting', was: 'Call a friend instead of texting' }],
  ['Invite someone', '🙋', 'spirit', { per: 'week', was: 'Invite someone to do something' }],
  ['No Insta or TikTok', '🚫', 'discipline', { was: 'No Instagram or TikTok' }],
];

const lower = (name) => name.trim().toLowerCase();
/** All the ready-made ones the app knows, also those it no longer suggests. */
export const ALL_HABITS = [...HABIT_GROUPS.flatMap((g) => g.habits), ...RETIRED];
const NEW_NAME = new Map(ALL_HABITS.flatMap(([name, , , o]) => [o?.was ?? []].flat().map((old) => [lower(old), name])));

/** Lower-cased names, for "already added" checks. An old preset name counts as the name it has now. */
export const nameKey = (name) => lower(NEW_NAME.get(lower(name)) || name);

const PRESETS = new Map(ALL_HABITS.map((h) => [lower(h[0]), h]));
/** The ready-made habit with this name (or old name), or undefined. */
export const presetFor = (name) => PRESETS.get(nameKey(name));

/** Habits still under an old preset name get the short one, unless another habit in the list already has it. */
export function withShortNames(habits) {
  const taken = new Set(habits.map((h) => lower(h.name)));
  return habits.map((h) => {
    const name = NEW_NAME.get(lower(h.name));
    if (!name || taken.has(lower(name))) return h;
    taken.add(lower(name));
    return { ...h, name };
  });
}

/** Done once a week, any day (habit.per), rather than every day. */
export const isWeekly = (habit) => habit?.per === 'week';

/** The part of the day a habit belongs to: the one you chose, its preset's, or a guess from its name. */
export function whenOf(habit) {
  if (habit.when) return habit.when;
  if (habit.kind === 'sleep') return 'morning'; // it is about the night that ended
  const preset = presetFor(habit.name);
  if (preset) return preset[3]?.when || 'day';
  if (/\b(morning|breakfast|wake|waking|sunrise)\b/i.test(habit.name)) return 'morning';
  if (/\b(evening|night|bed|bedtime|sleep|dinner)\b/i.test(habit.name)) return 'evening';
  return 'day';
}
