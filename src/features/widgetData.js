import { STAGES, stageIndexFor } from './alter';
import { MACRO } from './diarySheets';
import { alterMood } from './insights';
import { whenOf } from './habitPresets';
import { iconFor } from './habitIcons';
import { stepGoal, waterGoal } from './healthData';
import { remaining } from './nutrition';
import { fmt } from './planUi';
import { programStatus } from './program';
import { progression } from './progression';
import { habitParts, isWeekly, weeklyDoneDay } from './store';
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

const MOMENTS = [
  ['morning', 'Morning'],
  ['day', 'Daytime'],
  ['evening', 'Evening'],
  ['week', 'This week'],
];

/** Two letters for Home Screens in one colour, where emojis can't be told apart: "Log food" → "LF". */
function initials(name) {
  const words = name.match(/[\p{L}\p{N}]+/gu) || [];
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
}

/**
 * The day's habits in the same groups as the Today tab (HabitList). `counts` is what Apple Health has
 * counted today: it fills the ring of habits like "10,000 steps". `icon` is a name in habitIcons.js.
 */
export function habitGroups(state, day, counts) {
  const core = programStatus(state, day).coreIds;
  const doneIds = state.completions[day] || [];
  const progress = (h) => {
    if (counts?.day !== day) return 0;
    const steps = stepGoal(h.name);
    const water = waterGoal(h.name);
    const part = steps ? counts.steps / steps : water ? counts.water / water : 0;
    return Math.min(1, Math.round(part * 20) / 20);
  };
  const rows = state.habits.flatMap((h) => {
    const weekly = isWeekly(h);
    const done = weekly ? !!weeklyDoneDay(state, h.id, day) : doneIds.includes(h.id);
    const dot = { key: h.id, icon: iconFor(h), emoji: h.emoji || '⭐', short: initials(h.name), done, core: core.includes(h.id), progress: progress(h) };
    const parts = habitParts(h);
    if (!parts) return [{ dot, group: weekly ? 'week' : whenOf(h) }];
    const ticked = state.parts?.[day]?.[h.id] || [];
    return parts.map((p) => ({ dot: { ...dot, key: `${h.id}:${p.key}`, icon: iconFor(h, p.key), done: done || ticked.includes(p.key) }, group: weekly ? 'week' : p.when }));
  });
  return MOMENTS.map(([key, title]) => ({ title, habits: rows.filter((r) => r.group === key).map((r) => r.dot) })).filter((g) => g.habits.length);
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
