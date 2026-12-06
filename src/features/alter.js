import { isReviewed } from './review';

// Alter ego: evolution stages (by level) and the four stats habits feed.

/** One alter per level, 1 to 10 (MAX_LEVEL): every level up is an evolution. */
export const STAGES = [
  { minLevel: 1, name: 'Dormant', color: '#8A8AA0', glow: '#3A3A4A', desc: 'Your alter sleeps. Every habit you complete brings it closer to waking.' },
  { minLevel: 2, name: 'Stirring', color: '#8FA8C8', glow: '#2A3D55', desc: 'Something moves. The first days are the hardest, and you showed up.' },
  { minLevel: 3, name: 'Awakened', color: '#5CA8FF', glow: '#1E4D80', desc: 'Its eyes have opened. Your consistency is starting to show.' },
  { minLevel: 4, name: 'Kindled', color: '#3FD0E8', glow: '#135A66', desc: 'A spark caught. The habits are starting to feel like yours.' },
  { minLevel: 5, name: 'Focused', color: '#7C8CFF', glow: '#2A3080', desc: 'Armoured by routine. Distractions bounce off it now.' },
  { minLevel: 6, name: 'Ascending', color: '#B57CFF', glow: '#4B2A80', desc: 'Energy gathers around it. You are becoming someone new.' },
  { minLevel: 7, name: 'Winged', color: '#E57CFF', glow: '#6A2A80', desc: 'The first wings. What used to be effort is now just who you are.' },
  { minLevel: 8, name: 'Ascended', color: '#2BD9A6', glow: '#0F5A47', desc: 'Wings of discipline. Few people make it this far.' },
  { minLevel: 9, name: 'Radiant', color: '#FF9F43', glow: '#80400F', desc: 'Crowned by months of work. People notice the change.' },
  { minLevel: 10, name: 'Reborn', color: '#FFC845', glow: '#80600F', desc: 'Fully reborn. The person you used to be is gone.' },
];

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
 * +1 Spirit per daily review, +1 Discipline per full day free on a quit tracker.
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
    points.discipline += Math.floor((now - q.startedAt) / DAY);
  }
  return points;
}
