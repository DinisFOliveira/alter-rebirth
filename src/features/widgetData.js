import { stageIndexFor, stages, wornStage } from './alter';
import { styleOf } from './alterStyle';
import { nowHHMM, shiftTime, toMin } from './clock';
import { addDays, dayKey, shiftDay } from './dates';
import { MACRO } from './diarySheets';
import { runningTimer } from './habitTimers';
import { alterMood } from './insights';
import { whenOf } from './habitPresets';
import { iconIn } from './habitIcons';
import { habitDone, isCounted, timesOf, weekOf } from './habitWeek';
import { goalToday, kindOf } from './habitGoals';
import { minuteGoal } from './healthData';
import { daySummary, eur, monthSummary } from './money';
import { remaining } from './nutrition';
import { shortDate } from './plan';
import { fmt } from './planUi';
import { habitsOn } from './pauses';
import { coreFor, programStatus } from './program';
import { progression } from './progression';
import { habitParts, isWeekly } from './store';
import { isAsleep, nightStart } from './sleep';
import { colors } from './theme';
import { accountInfo, amountIn, counts, inEuros, staleDays, walletTotal, worthChange } from './wallet';
import { minimumIds } from './wellbeing';
import { canTap } from './widgetTicks';

/** What the Home Screen widgets show, worked out from the app's state. No null or undefined: iOS can't store them. */

export function todayProps(state, day) {
  const r = remaining(state, day);
  // Before you set a goal there is nothing to be left of: only what you ate.
  const set = !!state.nutrition?.goal;
  const goal = set ? r.targets.kcal + r.exercise.kcal : 0;
  const macro = (label, key, color) => {
    const eaten = r.food[key] || 0;
    const target = set ? r.targets[key] || 0 : 0;
    return {
      label,
      short: label[0],
      amount: target ? `${fmt(eaten)} / ${fmt(target)} g` : `${fmt(eaten)} g`,
      progress: target ? eaten / target : 0,
      color: target && eaten > target ? MACRO.over : color,
    };
  };
  return {
    figure: fmt(set ? Math.abs(r.left) : r.food.kcal),
    caption: !set ? 'kcal eaten' : r.left < 0 ? 'kcal over' : 'kcal left',
    progress: goal > 0 ? r.food.kcal / goal : 0,
    color: set && r.left < 0 ? MACRO.over : MACRO.k,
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
 * counted today: it fills the ring of habits with a goal, like "Steps". `icon` is a name in habitIcons.js.
 */
export function habitGroups(state, day, counts) {
  const core = programStatus(state, day).coreIds;
  const progress = (h) => {
    // "4 times a week": how far the week is.
    if (isCounted(h)) return Math.min(1, weekOf(state, h, day).count / timesOf(h));
    const timed = !kindOf(h) && counts?.day === day ? minuteGoal(h) : null;
    const part = timed ? (counts[timed.count] || 0) / timed.min : (goalToday(state, h, counts, day)?.part ?? 0);
    return Math.min(1, Math.round(part * 20) / 20);
  };
  const rows = habitsOn(state, day).flatMap((h) => {
    const weekly = isWeekly(h);
    const done = habitDone(state, h, day);
    const that = (state.completions?.[day] || []).includes(h.id);
    const dot = { key: h.id, name: h.name, tap: canTap(h, done, that), icon: iconIn(state.habits, h), emoji: h.emoji || '⭐', short: initials(h.name), done, core: core.includes(h.id), progress: progress(h) };
    const parts = habitParts(h);
    if (!parts) return [{ dot, group: weekly ? 'week' : whenOf(h) }];
    const ticked = state.parts?.[day]?.[h.id] || [];
    return parts.map((p) => ({ dot: { ...dot, key: `${h.id}:${p.key}`, name: `${h.name}, ${p.label}`, icon: iconIn(state.habits, h, p.key), done: done || ticked.includes(p.key) }, group: weekly ? 'week' : p.when }));
  });
  return MOMENTS.map(([key, title]) => ({ title, habits: rows.filter((r) => r.group === key).map((r) => r.dot) })).filter((g) => g.habits.length);
}

/** The same for Android's widget, which is told the next days at once: [{ day, habits }], in one list. */
export function habitDays(state, today, counts, days = 4) {
  return Array.from({ length: days }, (_, n) => shiftDay(today, n)).map((day) => ({ day, habits: habitGroups(state, day, counts).flatMap((g) => g.habits) }));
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

const round = (n) => `€${fmt(Math.round(n))}`;

/** An account kept by hand for longer than this may well be wrong by now, like in the app. */
const OLD_DAYS = 14;

/**
 * What you have, here and there, for the wallet widget: every account with how much is in it, the biggest first, and when
 * that was true. The widget can't ask anybody: its numbers are from the last time the app was open.
 * `shown`: Face ID was just asked for (moneyLock.js). Blurred, no amount goes to the widget at all.
 */
export function walletProps(state, day, shown = false) {
  const { money } = state;
  const hide = !!state.prefs?.hideMoney && !shown;
  // Practice money isn't yours. Other currencies are, but can't be added up.
  const mine = (money.accounts || []).filter((a) => !a.demo);
  const list = [...mine.filter(counts).sort((a, b) => (b.value || 0) - (a.value || 0)), ...mine.filter((a) => !inEuros(a))];
  const total = walletTotal(money);
  const dayOf = (a) => (a.at ? dayKey(new Date(a.at)) : '');
  const last = list.reduce((x, a) => ((a.at || 0) > (x?.at || 0) ? a : x), null);
  const lastDay = last ? dayOf(last) : '';
  const change = hide || !list.length ? null : worthChange(money, day);
  const [whole, cents] = eur(total).split('.');
  return {
    hidden: hide,
    total: hide ? '' : whole,
    cents: hide || !cents ? '' : `.${cents}`,
    // A day by its date stays true for as long as nobody opens the app.
    asOf: !lastDay ? '' : lastDay === day ? nowHHMM(new Date(last.at)) : lastDay === shiftDay(day, -1) ? 'yesterday' : shortDate(lastDay),
    change: change && Math.abs(change.by) >= 0.01 ? `${change.by > 0 ? '↑' : '↓'} ${eur(Math.abs(change.by))} since ${shortDate(change.since)}` : '',
    up: !!change && change.by > 0,
    rows: list.map((a) => {
      const kind = accountInfo(a);
      const on = dayOf(a);
      return {
        key: a.id,
        symbol: kind.sf,
        color: kind.color,
        name: a.name || kind.label,
        amount: hide ? '' : amountIn(a, a.value || 0),
        // Only what isn't from the same day as the newest one says so.
        age: on && on !== lastDay ? shortDate(on) : '',
        old: (staleDays(a, day) ?? 0) > OLD_DAYS,
        part: counts(a) && total > 0 ? Math.max(0, a.value || 0) / total : 0,
      };
    }),
    // What the accounts from each place in the list on add up to, for a widget without room for all of them.
    rest: list.map((_, i) => (hide ? '' : eur(list.slice(i).filter(counts).reduce((n, a) => n + (a.value || 0), 0)))),
  };
}

/** What is safe to spend today and what the month has left. Without a budget: what you spent. Only the Apple Watch shows it. */
export function moneyProps(state, day) {
  const d = daySummary(state, day);
  const m = monthSummary(state, day);
  if (d.left == null) {
    return { title: 'SPENT TODAY', figure: eur(d.spent), caption: `${round(m.spent)} in ${m.name}`, progress: 0, color: colors.accentText, over: false };
  }
  const over = d.left < 0;
  return {
    title: d.gone && d.over ? 'OVER THIS MONTH' : over ? 'OVER TODAY' : 'SAFE TO SPEND',
    figure: round(over || d.gone ? d.over : d.left),
    caption: d.gone ? (d.after ? `New budget in ${d.after + 1} days` : 'New budget tomorrow') : m.left < 0 ? `${round(-m.left)} over in ${m.name}` : `${round(m.left)} left in ${m.name}`,
    // How much of today's money is gone.
    progress: d.allowance > 0 ? Math.min(1, Math.round((d.spent / d.allowance) * 50) / 50) : 1,
    color: over ? colors.fire : colors.accent2,
    over,
  };
}

/** The perfect streak and what the day still asks, for the Lock Screen: today, or a day to come as it will start. */
export function streakProps(state, day) {
  const { streak, todayPerfect, todayRest, todayVacation } = progression(state, day);
  const rough = !!state.badDays?.[day] && !todayPerfect;
  // In exams only a few core habits count, on a rough day only the minimum, and on time off nothing does.
  const asked = todayVacation ? [] : rough ? minimumIds(state, day) : coreFor(state, day);
  const done = asked.filter((id) => (state.completions[day] || []).includes(id)).length;
  const left = asked.length - done;
  return {
    streak,
    done,
    total: asked.length,
    line: todayVacation ? 'Time off' : !asked.length ? 'No core habits yet' : todayPerfect ? 'Perfect day ✓' : todayRest ? 'Day kept ✓' : rough ? `${left} to keep the day` : `${left} to a perfect day`,
  };
}

/** How long a finished countdown stays on the Lock Screen. */
export const LIVE_LINGER_MS = 10 * 60 * 1000;

/** The countdown to show on the Lock Screen: the rest between sets, then the focus timer, then a habit's. */
export function liveTimer(state, rest) {
  if (state.reminders?.off?.timer) return null;
  if (rest) {
    const { name, set, of } = rest.next;
    return { title: 'Rest', over: 'Next set', line: `${name} · set ${set} of ${of}`, symbol: 'dumbbell.fill', color: colors.accentText, from: rest.from, to: rest.endsAt };
  }
  if (state.timer) {
    const { mode, startedAt, endsAt } = state.timer;
    const focus = mode === 'focus';
    return {
      title: focus ? 'Focus' : 'Break',
      over: focus ? 'Block done' : 'Break over',
      line: focus ? `${Math.round((endsAt - startedAt) / 60000)} min, one thing at a time` : 'Away from the screen',
      symbol: focus ? 'brain.head.profile' : 'cup.and.saucer.fill',
      color: focus ? colors.accentText : colors.fire,
      from: startedAt,
      to: endsAt,
    };
  }
  const run = runningTimer(state);
  const habit = run && state.habits.find((h) => h.id === run.id);
  if (!habit) return null;
  const { total } = state.habitTimers[run.id];
  return {
    title: habit.name,
    over: `${habit.name} done`,
    line: `${Math.round(total / 60000)} min`,
    symbol: 'timer',
    color: colors.accentText,
    from: run.endsAt - total,
    to: run.endsAt,
  };
}

/** The alter you wear, in the style you chose: its place (0 to 9), name and colours. */
export function wornAlter(state, stage) {
  const style = styleOf(state.prefs?.alterStyle);
  const worn = wornStage(state, stage);
  return { ...stages(style)[worn], style, stage: worn };
}

/** The hours your alter sleeps (see isAsleep), or null if it never does. */
export function alterNight(state) {
  const bed = nightStart(state);
  let up = bed;
  for (let i = 0; i < 24 * 60 && isAsleep(state, up); i += 1) up = shiftTime(up, 1);
  return up === bed ? null : { bed, up };
}

/** When its widget changes by itself, up to `days` from now: at midnight, when it falls asleep and when it wakes up. */
export function alterMoments(state, now, days = 3) {
  const night = alterNight(state);
  const at = Array.from({ length: days }, (_, n) => {
    const d = addDays(now, n);
    return ['00:00', night?.bed, night?.up].filter(Boolean).map((time) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, toMin(time)));
  }).flat();
  const later = [...new Set(at.map(Number))].filter((ms) => ms > now.getTime()).sort((a, b) => a - b);
  return [now, ...later.map((ms) => new Date(ms))].map((date) => ({ date, day: dayKey(date), asleep: isAsleep(state, nowHHMM(date)) }));
}

/** Which figure (see alterImages.js) and which glow. `day` is today, or tomorrow for what shows after midnight. */
export function alterLook(state, day, today, asleep = false) {
  const prog = progression(state, today);
  // A new alter stays a secret until the app has shown it to you.
  const s = wornAlter(state, Math.min(stageIndexFor(prog.level), state.seenStage ?? 0));
  const { stage } = s;
  const mood = day === today ? alterMood(state, today, prog.todayPerfect, prog.missedYesterday).key : 'calm';
  const perfect = day === today && prog.todayPerfect;
  const tired = mood === 'tired';
  let eyes = 'calm';
  if (stage > 0 && s.ink) eyes = asleep ? 'asleep' : perfect ? 'bright' : tired ? 'tired' : 'calm'; // a shadow's eye burns on a perfect day only
  else if (stage > 0) eyes = asleep || tired ? 'tired' : mood === 'proud' || mood === 'fire' || stage === 9 ? 'bright' : 'calm';
  return {
    figure: `${s.style}-${stage + 1}-${eyes}`,
    label: `Your alter: ${s.name}, level ${prog.level}`,
    // Ends in the grey of the other widgets, so they look like one set side by side.
    // A shadow is black, so its colour has to be the light.
    glow: s.ink ? [mix(colors.bg, s.ink, s.shines ? 0.55 : 0.85), mix(colors.bg, s.ink, s.shines ? 0.2 : 0.42), '#1C1C1E'] : [mix(colors.bg, s.color, 0.1 + 0.02 * stage), mix(colors.bg, s.glow, 0.12 + 0.03 * stage), '#1C1C1E'],
  };
}
