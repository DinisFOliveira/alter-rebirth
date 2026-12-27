import { cleanTotal } from './quitRules';
import { isReviewed } from './review';
import { alterStyle } from './alterStyle';

// Alter ego: evolution stages (by level) and the four stats habits feed.

/** One alter per level, 1 to 10 (MAX_LEVEL): every level up is an evolution. These are the drawn ones, Angel and Mini. */
export const STAGES = [
  { minLevel: 1, name: 'Dormant', color: '#8A8AA0', glow: '#3A3A4A', desc: 'Your alter sleeps. Every habit you complete brings it closer to waking.', motivation: 'Every habit you tick wakes it a little.' },
  { minLevel: 2, name: 'Stirring', color: '#8FA8C8', glow: '#2A3D55', desc: 'Something moves. The first days are the hardest, and you showed up.', motivation: 'Keep showing up. Level 3 opens its eyes.' },
  { minLevel: 3, name: 'Awakened', color: '#5CA8FF', glow: '#1E4D80', desc: 'Its eyes have opened. Your consistency is starting to show.', motivation: 'Now it sees you. Give it something to watch.' },
  { minLevel: 4, name: 'Kindled', color: '#3FD0E8', glow: '#135A66', desc: 'A spark caught. The habits are starting to feel like yours.', motivation: 'Small sparks, every day. That is how fires start.' },
  { minLevel: 5, name: 'Focused', color: '#7C8CFF', glow: '#2A3080', desc: 'Armoured by routine. Distractions bounce off it now.', motivation: 'You are building armour out of routine. Keep stacking days.' },
  { minLevel: 6, name: 'Ascending', color: '#B57CFF', glow: '#4B2A80', desc: 'Energy gathers around it. You are becoming someone new.', motivation: 'Halfway. The version of you at level 10 is already on the way.' },
  { minLevel: 7, name: 'Winged', color: '#E57CFF', glow: '#6A2A80', desc: 'The first wings. What used to be effort is now just who you are.', motivation: 'The hard part is behind you. Do not land now.' },
  { minLevel: 8, name: 'Ascended', color: '#2BD9A6', glow: '#0F5A47', desc: 'Wings of discipline. Few people make it this far.', motivation: 'Few get here. Protect your streak like it is the whole point.' },
  { minLevel: 9, name: 'Radiant', color: '#FF9F43', glow: '#80400F', desc: 'Crowned by months of work. People notice the change.', motivation: 'One level left. Finish what you started.' },
  { minLevel: 10, name: 'Reborn', color: '#FFC845', glow: '#80600F', desc: 'Fully reborn. The person you used to be is gone.', motivation: 'You did it. Now keep it: who you are is what you do every day.' },
];

/**
 * The shadow of the person, that comes closer with every level: it wakes under a hood, stands up, breaks loose, and in the
 * end steps out into the light. It has no colour while it sleeps, and warms up from there.
 * `ink` is the colour of its wall and its fire, `eye` the light in its eyes, and `flame` how far the fire of one of them
 * goes on a perfect day, next to the picture: small, until the last. The last one is the light itself (`shines`): white on a dark wall.
 */
const SHADOWS = [
  { name: 'Dormant', color: '#A9A9B2', glow: '#2A2A30', ink: '#74747A', eye: '#E6E6F2', desc: 'Your shadow, asleep under its hood. Every habit you complete brings it closer to waking.', motivation: 'Every habit you tick wakes it a little.' },
  { name: 'Stirring', color: '#8FA8C8', glow: '#1E3350', ink: '#44699C', eye: '#EAF2FF', desc: 'Two lines of light in the dark. The first days are the hardest, and you showed up.', motivation: 'Keep showing up. Level 3 opens its eyes.' },
  { name: 'Awakened', color: '#5CA8FF', glow: '#0E3F86', ink: '#1C7DFF', eye: '#E8F3FF', desc: 'Its eyes are open, and they are on you. Your consistency is starting to show.', motivation: 'Now it sees you. Give it something to watch.' },
  { name: 'Kindled', color: '#3FD0E8', glow: '#0A4C5C', ink: '#0FAFD0', eye: '#E4FBFF', desc: 'The hood is down. The habits are starting to feel like yours.', motivation: 'Small sparks, every day. That is how fires start.' },
  { name: 'Focused', color: '#8E98FF', glow: '#20267E', ink: '#4A57FF', eye: '#ECEEFF', desc: 'It stopped hiding. Distractions go right through it now.', motivation: 'Nothing sticks to a shadow. Keep stacking days.' },
  { name: 'Ascending', color: '#D98AFF', glow: '#4E0863', ink: '#A800D0', flame: 0.21, eye: '#F6EEFF', desc: 'It stands as tall as you do, and the dark moves with it. You are becoming someone new.', motivation: 'Halfway. The version of you at level 10 is already on the way.' },
  { name: 'Unbound', color: '#FF7AD0', glow: '#640A45', ink: '#E0189A', flame: 0.225, eye: '#FCEEFF', desc: 'The chains are broken. What used to be effort is now just who you are.', motivation: 'The hard part is behind you. Do not go back.' },
  { name: 'Unleashed', color: '#FF7466', glow: '#6B120C', ink: '#E8241A', flame: 0.24, eye: '#FFEDE8', desc: 'Everything that used to hold you back now fights on your side.', motivation: 'Few get here. Protect your streak like it is the whole point.' },
  { name: 'Ascended', color: '#FF9F43', glow: '#6E350A', ink: '#F07A10', flame: 0.27, eye: '#FFF3E2', desc: 'Crowned by months of work. People notice the change.', motivation: 'One level left. Finish what you started.' },
  { name: 'Reborn', color: '#FFC845', glow: '#6B4A05', ink: '#F2AC10', flame: 0.534, shines: true, eye: '#FFF8E0', desc: 'It stepped out of your shadow and into the light. The person you used to be is gone.', motivation: 'You did it. Now keep it: who you are is what you do every day.' },
].map((s, i) => ({ ...s, minLevel: STAGES[i].minLevel }));

/** The themed alters: each level is a world of its own, from a tomb to the stars. `eye` is the light in its eyes and its sparks. */
const THEMED = [
  { name: 'Dormant', color: '#DDBB85', glow: '#4A3416', eye: '#FFE3AE', desc: 'A ruler asleep in the tomb, under years of sand. Every habit you complete clears a little more.', motivation: 'Every habit you tick moves some sand.' },
  { name: 'Stirring', color: '#6FB8FF', glow: '#0F3A66', eye: '#BFE3FF', desc: 'The ice is cracking. The first days are the hardest, and you showed up.', motivation: 'Keep showing up. At level 3 it stands.' },
  { name: 'Awakened', color: '#D5DCE8', glow: '#5A1A1C', eye: '#FFF0C8', desc: 'On its feet, with an oath to keep. Your consistency is starting to show.', motivation: 'Now it stands guard. Give it something to protect.' },
  { name: 'Kindled', color: '#FF8A3D', glow: '#6B2A08', eye: '#FFC98A', desc: 'The fire caught, and it burns from the inside. The habits are starting to feel like yours.', motivation: 'Small sparks, every day. That is how fires start.' },
  { name: 'Focused', color: '#8A90FF', glow: '#1B1F7A', eye: '#C9CEFF', desc: 'Calm, armoured and exact. Distractions bounce off it now.', motivation: 'You are building armour out of routine. Keep stacking days.' },
  { name: 'Ascending', color: '#B57CFF', glow: '#3A1470', eye: '#E6C8FF', desc: 'It rises from deep water with its own light. You are becoming someone new.', motivation: 'Halfway. The version of you at level 10 is already on the way.' },
  { name: 'Winged', color: '#3FD0E8', glow: '#0F5060', eye: '#BDF6FF', desc: 'The first wings. What used to be effort is now just who you are.', motivation: 'The hard part is behind you. Do not land now.' },
  { name: 'Unleashed', color: '#FF6A5C', glow: '#6B120C', eye: '#FFC46B', desc: 'Everything that used to hold you back now fights on your side.', motivation: 'Few get here. Protect your streak like it is the whole point.' },
  { name: 'Ascended', color: '#FFC845', glow: '#6B4A05', eye: '#FFF1B8', desc: 'Armour of gold, earned one day at a time. People notice the change.', motivation: 'One level left. Finish what you started.' },
  { name: 'Reborn', color: '#EDE8FF', glow: '#3A3550', eye: '#FFFFFF', desc: 'Armour is not what holds it together any more: stars are. The person you used to be is gone.', motivation: 'You did it. Now keep it: who you are is what you do every day.' },
].map((s, i) => ({ ...s, minLevel: STAGES[i].minLevel }));

/** The alter you wear: the one you equipped (`prefs.alterStage`), if you ever unlocked it, or else `stage`, the one of your level. */
export function wornStage(state, stage) {
  const equipped = state.prefs?.alterStage;
  return Number.isInteger(equipped) && equipped >= 0 && equipped <= Math.max(stage, state.bestStage ?? 0) ? equipped : stage;
}

// The styles with names and colours of their own.
const OWN = { default: SHADOWS, themed: THEMED };

/** The ten alters as the style in use names and colours them. */
export const stages = (style = alterStyle()) => OWN[style] ?? STAGES;

export function stageIndexFor(level) {
  let index = 0;
  STAGES.forEach((s, i) => {
    if (level >= s.minLevel) index = i;
  });
  return index;
}

export const STATS = {
  body: { label: 'Body', icon: '💪', color: '#FF4F4F' },
  mind: { label: 'Mind', icon: '🧠', color: '#5CA8FF' },
  spirit: { label: 'Spirit', icon: '✨', color: '#B57CFF' },
  discipline: { label: 'Discipline', icon: '🛡️', color: '#2BD9A6' },
};
export const STAT_KEYS = Object.keys(STATS);

const DAY = 24 * 60 * 60 * 1000;

/**
 * Stat points: +1 per habit completion (to that habit's stat),
 * +1 Spirit per daily review, +1 Discipline per full clean day on a quit tracker (a slip takes none away).
 */
export function computeStats(state, now = Date.now()) {
  const statById = Object.fromEntries([...(state.archivedHabits || []), ...state.habits].map((h) => [h.id, h.stat || 'discipline']));
  const points = { body: 0, mind: 0, spirit: 0, discipline: 0 };
  for (const ids of Object.values(state.completions)) {
    for (const id of ids) {
      const stat = statById[id];
      if (stat) points[stat] += 1;
    }
  }
  for (const entry of Object.values(state.journal)) {
    if (isReviewed(entry)) points.spirit += 1;
  }
  for (const q of state.quits) {
    points.discipline += Math.floor(cleanTotal(q, now) / DAY);
  }
  return points;
}
