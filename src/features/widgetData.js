import { STAGES, stageIndexFor } from './alter';
import { MACRO } from './diarySheets';
import { alterMood } from './insights';
import { remaining } from './nutrition';
import { fmt } from './planUi';
import { progression } from './progression';
import { colors } from './theme';

/** What the Home Screen widgets show, worked out from the app's state. No null or undefined: iOS can't store them. */

export function todayProps(state, day) {
  const r = remaining(state, day);
  const goal = r.targets.kcal + r.exercise.kcal;
  const macro = (label, key, color) => {
    const eaten = r.food[key] || 0;
    const target = r.targets[key] || 0;
    return {
      label,
      short: label[0],
      amount: target ? `${fmt(eaten)} / ${fmt(target)} g` : `${fmt(eaten)} g`,
      progress: target ? eaten / target : 0,
      color: target && eaten > target ? MACRO.over : color,
    };
  };
  return {
    figure: fmt(Math.abs(r.left)),
    caption: r.left < 0 ? 'kcal over' : 'kcal left',
    progress: goal > 0 ? r.food.kcal / goal : 0,
    color: r.left < 0 ? MACRO.over : MACRO.k,
    macros: [macro('Protein', 'protein', MACRO.p), macro('Carbs', 'carbs', MACRO.c), macro('Fat', 'fat', MACRO.f)],
  };
}

const mix = (a, b, part) =>
  `#${[1, 3, 5]
    .map((i) => {
      const from = parseInt(a.slice(i, i + 2), 16);
      const to = parseInt(b.slice(i, i + 2), 16);
      return Math.round(from + (to - from) * part)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;

/** Which figure (see alterImages.js) and which glow. `day` is today, or tomorrow for what shows after midnight. */
export function alterLook(state, day, today) {
  const prog = progression(state, today);
  // A new alter stays a secret until the app has shown it to you.
  const stage = Math.min(stageIndexFor(prog.level), state.seenStage ?? 0);
  const s = STAGES[stage];
  const mood = day === today ? alterMood(state, today, prog.todayPerfect, prog.missedYesterday).key : 'calm';
  const eyes = stage === 0 ? 'calm' : mood === 'tired' ? 'tired' : mood === 'proud' || mood === 'fire' || stage === 9 ? 'bright' : 'calm';
  return {
    figure: `${stage + 1}-${eyes}`,
    label: `Your alter: ${s.name}, level ${stage + 1}`,
    glow: [mix(colors.bg, s.color, 0.1 + 0.02 * stage), mix(colors.bg, s.glow, 0.12 + 0.03 * stage), colors.bg],
  };
}
