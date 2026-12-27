import React, { useEffect, useState } from 'react';
import { LayoutAnimation } from 'react-native';
import * as Haptics from 'expo-haptics';
import { tickNote } from './alterFacts';
import { dayTitle } from './dayLine';
import { PLAN_HABITS, nameKey } from './habitPresets';
import { habitDone, isCounted, weekOf } from './habitWeek';
import { useNow } from './now';
import { celebrate } from './Party';
import { isPerfectDay, programStatus } from './program';
import { progression } from './progression';
import { NIGHT_ENDS } from './review';
import { addDays, dayKey, isWeekly, useStore, weeklyDoneDay } from './store';
import { playSound, prepareSound, soundOf } from './tickSound';
import { showToast } from './toast';
import { isVacation } from './wellbeing';
import { weighLine } from './weighLine';
import WeighSheet from './WeighSheet';
import YesterdaySheet from './YesterdaySheet';

/**
 * Ticking a habit by hand, the same everywhere (Today and the row under the alter): the buzz, the sound, the XP it earns,
 * the question when yesterday's is missing, and the number for "Weigh in". Put `sheet` in the screen: it is those two.
 * `back`: the ticks are for yesterday, with nothing to ask.
 */
export function useHabitTick({ back = false } = {}) {
  const { state, toggleHabit, togglePart, setPref, logWeight } = useStore();
  const [asking, setAsking] = useState(null); // { habit, part?, isLast? }: ticked, but yesterday is missing
  const [weighing, setWeighing] = useState(null); // "Weigh in", waiting for its number
  const now = useNow();
  const today = dayKey(now);
  const doneToday = state.completions[today] || [];
  // One counted by the week has nothing left to ask once it was done today, or as many times as it wants.
  const isDone = (h) => habitDone(state, h, today);

  const sound = soundOf(state);
  useEffect(() => {
    prepareSound(sound);
  }, [sound]);

  /** What ticking a habit earns, shown for a moment: "+10 XP". `lead`: something to say before it. */
  const xpToast = (habit, lead) => {
    const prog = progression(state, today);
    const { dayIds } = programStatus(state, today);
    const after = [...doneToday, habit.id];
    const next = { ...state, completions: { ...state.completions, [today]: after } };
    const gain = (progression(next, today).earned[today] ?? 0) - (prog.earned[today] ?? 0);
    const perfectAfter = !prog.todayVacation && dayIds.length > 0 && dayIds.every((id) => after.includes(id));
    const week = isCounted(habit) ? weekOf(next, habit, today) : null;
    const earned = gain > 0 ? `+${gain} XP  ·  ` : '';
    if (week?.count === week?.times && week) {
      celebrate({ key: `week-${habit.id}-${today}`, text: `${earned}${habit.name}, ${week.count} of ${week.times} this week` });
    } else if (perfectAfter && !prog.todayPerfect) {
      celebrate({ key: `perfect-${today}`, text: `${earned}Perfect day` });
    } else {
      // The extras' XP for the day can be full already.
      const said = week && week.count < week.times ? `  ·  ${week.count} of ${week.times} this week` : '';
      const note = said || lead ? null : tickNote(state, habit, now); // rare: it is back after days, or its longest run
      const xp = gain > 0 ? `+${gain} XP` : lead ? null : `✓ ${habit.name}`;
      showToast([lead, xp, note].filter(Boolean).join('  ·  ') + said);
    }
  };

  /** The same for a countdown that ended. It ticks the day it was started on, which can be over already. */
  const timedToast = (habit) => {
    const day = state.habitTimers?.[habit.id]?.day ?? today;
    if (day < today) showToast(`✓ ${habit.name}  ·  for ${day === dayKey(addDays(now, -1)) ? 'yesterday' : dayTitle(day)}`);
    else if (!isDone(habit)) xpToast(habit);
  };

  const tick = (habit) => {
    const counted = isCounted(habit);
    const wasDone = counted ? doneToday.includes(habit.id) : isDone(habit);
    Haptics.impactAsync(wasDone ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!wasDone) {
      playSound(sound);
      xpToast(habit);
    }
    // A part of the day that is all done folds away.
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    // One done once a week is unticked on the day it was done; the others have a tick of their own each day.
    toggleHabit(habit.id, isWeekly(habit) && !counted && wasDone ? weeklyDoneDay(state, habit.id, today) : today);
  };

  // The last part completes the habit.
  const tickPart = (habit, part, isLast) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (isLast) xpToast(habit);
    if (!isDone(habit) && !state.parts?.[today]?.[habit.id]?.includes(part)) playSound(sound);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    togglePart(habit.id, part, today);
  };

  // A habit you do most days that yesterday is missing was probably done and forgotten, so ticking it
  // asks which day it is for, until you say "today" once: a day that went badly isn't ten questions the next
  // morning. After midnight it is asked for every habit: yesterday has only just ended.
  const yesterday = dayKey(addDays(now, -1));
  const missedYesterday = (habit, part) => {
    if ((isWeekly(habit) && !isCounted(habit)) || isVacation(state, yesterday)) return false;
    const doneOn = (day) => (state.completions[day] || []).includes(habit.id);
    if (doneOn(yesterday) || (part && state.parts?.[yesterday]?.[habit.id]?.includes(part))) return false;
    if (now.getHours() < NIGHT_ENDS) return true;
    if (isWeekly(habit)) return false; // a day without it is no surprise
    return state.prefs?.notYesterday !== today && [2, 3, 4, 5, 6, 7, 8].some((n) => doneOn(dayKey(addDays(now, -n))));
  };
  const onToggle = (habit) => {
    // Yesterday has only just ended: which day comes before how much.
    const which = now.getHours() < NIGHT_ENDS && missedYesterday(habit);
    if (isDone(habit)) tick(habit);
    // The plan goes by the number, not by the tick, so it is asked for right here.
    else if (nameKey(habit.name) === nameKey(PLAN_HABITS.weighIn) && state.body.weights[today] == null && !which) setWeighing(habit);
    else if (missedYesterday(habit)) setAsking({ habit });
    else tick(habit);
  };
  // Yesterday's, one by one, from the switch above the habits.
  const isDoneBack = (h) => habitDone(state, h, yesterday);
  const xpBack = (habit, next) => {
    const saved = !isPerfectDay(state, yesterday) && isPerfectDay(next, yesterday);
    const xp = (progression(next, today).earned[yesterday] ?? 0) - (progression(state, today).earned[yesterday] ?? 0);
    showToast(saved ? '🔥 Yesterday is a perfect day now' : `${xp > 0 ? `+${xp} XP` : `✓ ${habit.name}`}  ·  for yesterday`);
  };
  const withTick = (habit) => ({ ...state, completions: { ...state.completions, [yesterday]: [...(state.completions[yesterday] || []), habit.id] } });
  const tickBack = (habit) => {
    const once = isWeekly(habit) && !isCounted(habit); // done on another day of the week, a tap takes that one back
    const did = once ? isDoneBack(habit) : (state.completions[yesterday] || []).includes(habit.id);
    Haptics.impactAsync(did ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!did) {
      playSound(sound);
      xpBack(habit, withTick(habit));
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    toggleHabit(habit.id, once && did ? weeklyDoneDay(state, habit.id, yesterday) : yesterday);
  };
  const onBack = (habit) => {
    if (!isDoneBack(habit) && nameKey(habit.name) === nameKey(PLAN_HABITS.weighIn) && state.body.weights[yesterday] == null) setWeighing(habit);
    else tickBack(habit);
  };
  const onPartBack = (habit, part, isLast) => {
    const ticked = isDoneBack(habit) || state.parts?.[yesterday]?.[habit.id]?.includes(part);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (!ticked) playSound(sound);
    if (isLast) xpBack(habit, withTick(habit));
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    togglePart(habit.id, part, yesterday);
  };
  const day = back ? yesterday : today;
  const lastKg = Object.entries(state.body.weights).reduce((a, b) => (b[0] < day && (!a || b[0] > a[0]) ? b : a), null)?.[1] ?? null;
  const onWeighed = (kg) => {
    setWeighing(null);
    if (kg == null) return back ? tickBack(weighing) : tick(weighing);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    playSound(sound);
    if (back) xpBack(weighing, withTick(weighing));
    else xpToast(weighing, weighLine(state.body.weights, today, kg));
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    return logWeight(day, kg);
  };
  const onPart = (habit, part, isLast) => {
    const ticked = isDone(habit) || state.parts?.[today]?.[habit.id]?.includes(part);
    if (!ticked && missedYesterday(habit, part)) setAsking({ habit, part, isLast });
    else tickPart(habit, part, isLast);
  };
  const onPickDay = (day) => {
    const { habit, part, isLast } = asking;
    setAsking(null);
    if (day === 'today') {
      if (now.getHours() >= NIGHT_ENDS) setPref('notYesterday', today);
      if (part) tickPart(habit, part, isLast);
      else tick(habit);
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    playSound(sound);
    if (part) togglePart(habit.id, part, yesterday);
    else toggleHabit(habit.id, yesterday);
    const after = { ...state, completions: { ...state.completions, [yesterday]: [...(state.completions[yesterday] || []), habit.id] } };
    const saved = !part && !isPerfectDay(state, yesterday) && isPerfectDay(after, yesterday);
    showToast(saved ? '🔥 Yesterday is a perfect day now' : `Counted for yesterday: ${habit.name}`);
  };

  const sheet = (
    <>
      <WeighSheet open={!!weighing} last={lastKg} onSave={onWeighed} onClose={() => setWeighing(null)} />
      <YesterdaySheet asking={asking?.habit ?? null} onPick={onPickDay} onClose={() => setAsking(null)} />
    </>
  );
  return back ? { isDone: isDoneBack, onToggle: onBack, onPart: onPartBack, sound, sheet } : { isDone, onToggle, onPart, timedToast, sound, sheet };
}
