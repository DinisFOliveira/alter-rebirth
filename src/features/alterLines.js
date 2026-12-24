/**
 * What your alter says when you tap it. Every level has a voice of its own: at the bottom it has no patience with you,
 * and it gets warmer with every level you earn. The level counts, not the alter you wear.
 * `bed` at bedtime, `todo` while a habit is missing ({habit} is its name), `last` when that one is all your day still
 * needs, `done` when nothing is missing. So a `todo` line never says or hints that it is the only one.
 */
import { coreFor, coreHabitIds } from './program';
import { nowHHMM } from './clock';
import { dayKey, shiftDay } from './dates';
import { isWeekly, whenOf } from './habitPresets';
import { weekOf } from './habitWeek';
import { isAsleep } from './sleep';
import { isVacation, lowMoodDays, timeOffNow } from './wellbeing';

export const VOICES = [
  // 1. Asleep for a thousand years, and not happy to be woken.
  {
    bed: ['Mmh. I was asleep. You should try it.', 'You wake me for this? Go to bed.', 'A thousand years I have slept. You can manage one night.', 'Put the light out. Some of us are buried here.', 'Zzz. What. No. Bed.'],
    todo: ['Mmh. {habit}. Then let me sleep.', 'You woke me and {habit} is not even done?', 'I dreamed you did {habit}. It was only a dream.', 'Wake me when {habit} is done.'],
    last: ['Only {habit} left. Then we both sleep.', '{habit}, and nobody wakes me again today.'],
    done: ['Huh. All done. Maybe I will open one eye.', 'You did everything? I must still be dreaming.', 'Good. Do that again tomorrow and I might wake up.'],
  },
  // 2. Cold.
  {
    bed: ['You want to see goals like this? Pathetic.', 'It is {time}. Is this the plan? Really?', 'Still scrolling. Still level 2. Notice anything?', 'Nobody ever got strong by staring at a phone at {time}.', 'Bed. That was not a suggestion.'],
    todo: ['{habit}. Not done. Shocking.', 'Tapping me will not do {habit} for you.', 'You had all day for {habit}. And here we are.', 'Big dreams. {habit} still open. Funny, that.'],
    last: ['One left. {habit}. Do not ruin it now.', 'All that work, and you stop at {habit}?'],
    done: ['All done. Once. Do not expect applause.', 'Fine. That was acceptable.', 'So you can do it. Then why not every day?'],
  },
  // 3. A drill sergeant.
  {
    bed: ['Lights out. Now.', 'Soldiers sleep when they can. You can. Go.', 'It is {time}. Phone down, eyes shut. Move.', 'You swore an oath to be better. Start with eight hours.', 'I stand guard tonight. You sleep. That is an order.'],
    todo: ['{habit}. On your feet.', 'No excuses. {habit}, right now.', 'I am still waiting for {habit}. I do not like waiting.', 'You are talking to me instead of doing {habit}. Why?'],
    last: ['One left: {habit}. Finish it.', '{habit}, then you are dismissed.'],
    done: ['Every box ticked. At ease.', 'Good work. Same again tomorrow, no excuses.', 'Orders carried out. I noticed.'],
  },
  // 4. Hot-headed.
  {
    bed: ['You are burning the wrong fuel. Go to sleep.', 'A fire that never rests burns out. Bed.', 'It is {time}! What are you still doing up?', 'I am cooling down for the night. So should you.', 'Tomorrow needs heat. Save some.'],
    todo: ['You have the spark. Now use it on {habit}.', 'Come on, {habit}! It will take less time than this.', 'I can feel you putting off {habit}. Stop it.', '{habit}. Light it up and be done.'],
    last: ['One spark left: {habit}. Go!', 'So close I can feel the heat. {habit}!'],
    done: ['Now that is a fire. Keep it lit.', 'All done! See? You had it in you.', 'Nothing left to burn today. Good.'],
  },
  // 5. Calm and exact.
  {
    bed: ['Discipline is also knowing when to stop. Sleep.', 'It is {time}. The day is finished. Let it be.', 'A sharp blade goes back in its sheath at night.', 'Nothing on that screen will matter in the morning.', 'One clean cut: phone down, eyes closed.'],
    todo: ['One thing at a time. {habit} is next.', '{habit} is still open. You know what to do.', 'Do {habit} without thinking about it. That is the trick.', 'This is where most people stop. Do {habit}.'],
    last: ['One cut left: {habit}.', 'Only {habit} is open. Close it.'],
    done: ['Nothing missing. Clean work.', 'Precise. Repeat it tomorrow.', 'Good form. This is becoming who you are.'],
  },
  // 6. Quiet and a little mysterious.
  {
    bed: ['The water is still. You should be too.', 'I will keep the lanterns. You go and rest.', 'Growth happens in the dark. Close your eyes.', 'It is {time}. Deep water, deep sleep.', 'You have come too far to lose it to a late night.'],
    todo: ['There is still a ripple out there: {habit}.', '{habit} is waiting. Quietly, but it is waiting.', 'You feel better after {habit}. You always do.', 'Do {habit}, and the water is a little calmer.'],
    last: ['One ripple left: {habit}.', 'Finish {habit} and let the day go still.'],
    done: ['All calm. You did the work.', 'Not a ripple left. Well done.', 'I see someone new rising. Keep going.'],
  },
  // 7. Encouraging.
  {
    bed: ['Even wings need to fold. Time for bed.', 'You did enough today. Go and rest.', 'It is {time}. Tomorrow we fly higher, if you sleep.', 'The hard part is behind you. Do not trip over bedtime.', 'Sleep now. That is training too.'],
    todo: ['Up we go. {habit} is next.', 'You have done harder things than {habit}.', '{habit} next. I will be right here.', 'Do not land yet. {habit} first.'],
    last: ['Almost there. {habit} and you are flying.', 'One more, and the whole day is yours: {habit}.'],
    done: ['Look at that. A full day, all yours.', 'Everything done. I am proud to be your alter.', 'That is how you stay in the air.'],
  },
  // 8. On your side, and proud of it.
  {
    bed: ['We won today. Champions sleep.', 'I fight for you all day. Let us both rest.', 'It is {time}. You have nothing left to prove tonight.', 'Your streak is worth more than one more video.', 'Rest up. Tomorrow has no chance against us.'],
    todo: ['You and me against {habit}. Easy.', 'We do not leave {habit} behind. Not at this level.', '{habit} stands in the way. Go get it.', 'You got here by doing things like {habit}. Do it again.'],
    last: ['Only {habit} stands between us and a perfect day.', 'One left. {habit}, and we win today.'],
    done: ['Unstoppable. Truly.', 'Another day won. They are adding up.', 'All of it done. I would follow you anywhere.'],
  },
  // 9. One step from the top.
  {
    bed: ["You are almost there. Don't lose track now, go to sleep!", 'One level left. It is won in bed tonight.', 'Kings rest too. Good night.', 'It is {time}. You have earned a long, golden sleep.', 'I am so proud of you. Now close your eyes.'],
    todo: ['{habit} next, my friend. Gold is made one piece at a time.', 'You know you will feel great after {habit}.', 'A crown is made of small things. {habit} is one.', 'Somebody who came this far can do {habit} smiling.'],
    last: ['So close. Just {habit}, and today is gold.', '{habit}, my friend. Then the day is yours.'],
    done: ['A golden day. You made it look easy.', 'All done. The crown suits you.', 'Remember where you started? Look at you now.'],
  },
  // 10. An old friend.
  {
    bed: ['Good night, friend. You did well today.', 'Sleep easy. There is nothing you need to fix tonight.', 'The stars can take it from here. Rest.', 'It is {time}. Be as kind to yourself as you are strong.', 'Same time tomorrow? Sleep well.'],
    todo: ['Whenever you are ready: {habit}.', '{habit} is still there. You will do it, you always do.', 'No rush. {habit} can be next.', 'You no longer need me to remind you of {habit}. I just like talking to you.'],
    last: ['Only {habit} is left. You always get there.', 'No rush. But {habit} would make today complete.'],
    done: ['Everything done. Just another day for you now.', 'You became who you wanted to be. Enjoy it.', 'I have nothing to teach you today. Go live a little.'],
  },
];

/** On a day you called rough, or after days of low mood, it is on your side whatever the level. */
export const SOFT = {
  bed: ['It was a hard day. You got through it. Rest now.', 'Nothing to prove tonight. Just sleep.', 'Tomorrow can be small. Good night.'],
  day: ['Today only the minimum counts. That is enough.', 'I am not going anywhere. Take it slowly.', 'You opened the app. On a day like this, that counts.', 'Hard days pass. Is there someone you could talk to today?'],
};
const AWAY = ['You are on vacation. So am I.', 'Nothing to do today. Enjoy it.', 'Rest is part of the plan. Have fun.'];
const ILL = ['Rest. Getting well is the only job today.', 'Water, sleep, repeat. I will be here.', 'Nothing can be lost. Get well first.'];
const EMPTY = ['Nothing to do yet. Pick a few habits on Today.', 'Give me one habit. We start there.', 'You choose the habits. I grow with them.'];

const LOW_DAYS = 2; // days in a row of low mood before it softens
const EVENING = '17:00';

/** The habits still to do today, core ones first. The evening ones wait for the evening, and one counted by the week comes up
 * only when its week needs today, or when you picked it last night for today. */
export function missingHabits(state, now) {
  const day = dayKey(now);
  const done = state.completions?.[day] || [];
  const core = coreHabitIds(state);
  const early = nowHHMM(now) < EVENING;
  const focus = state.journal?.[shiftDay(day, -1)]?.focusHabit;
  const left = state.habits.filter((h) => !done.includes(h.id) && (!isWeekly(h) || h.id === focus || weekOf(state, h, day).due) && !(early && whenOf(h) === 'evening'));
  return [...left.filter((h) => core.includes(h.id)), ...left.filter((h) => !core.includes(h.id))];
}

/** With "Support" on it is never hard on you: it speaks like it does near the top (see guide.js). */
const voiceOf = (state, level) => VOICES[Math.max(0, Math.min(state.prefs?.guide === 'support' ? Math.max(level, KIND) : level, VOICES.length) - 1)];
const KIND = 7;

/** The one thing missing for a perfect day. */
export function isLast(state, day, habit) {
  const left = coreFor(state, day).filter((id) => !(state.completions?.[day] || []).includes(id));
  return left.length === 1 && left[0] === habit.id;
}

/** Which lines fit this moment, and the habit they are about. `turn` counts the taps: each one is about the next habit. */
export function linesFor(state, now, level, turn = 0) {
  const day = dayKey(now);
  const voice = voiceOf(state, level);
  const asleep = isAsleep(state, nowHHMM(now));
  if (state.badDays?.[day] || lowMoodDays(state, day) >= LOW_DAYS) return { lines: asleep ? SOFT.bed : SOFT.day };
  if (asleep) return { lines: voice.bed };
  if (isVacation(state, day)) return { lines: timeOffNow(state, day)?.why === 'ill' ? ILL : AWAY };
  if (!state.habits.length) return { lines: EMPTY };
  const missing = missingHabits(state, now);
  if (!missing.length) return { lines: voice.done };
  const habit = missing[turn % missing.length];
  return { lines: isLast(state, day, habit) ? voice.last : voice.todo, habit: habit.name };
}

/** One of those lines, never the one just said. `last` is what this gave before; `random` goes from 0 to 1. */
export function pickLine(state, now, level, last = null, random = Math.random()) {
  const turn = last ? last.turn + 1 : 0;
  const { lines, habit } = linesFor(state, now, level, turn);
  const fresh = lines.filter((l) => l !== last?.line);
  const line = fresh[Math.floor(random * fresh.length)];
  return { turn, line, text: line.replace('{habit}', () => habit).replace('{time}', nowHHMM(now)) };
}
