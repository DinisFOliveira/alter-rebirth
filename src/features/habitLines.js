/**
 * Lines about one habit, for the ones the app knows by name: concrete, and true for anybody at that hour. Each one says
 * which habit it is, because the buttons under it are about that habit. `any`, or by the hour: `early` (before noon),
 * `day` (until 17:00), `late` (from 17:00). Never about how you look, what you weigh or what you should not have eaten.
 */
import { fmtDuration, nowHHMM } from './clock';
import { dayKey } from './dates';
import { nameKey } from './habitPresets';
import { isGym, timesOf, weekOf } from './habitWeek';
import { foodTargets } from './nutrition';
import { sleepMinutes } from './sleep';
import { activeProgram, nextDay } from './training';

export const HABIT_LINES = {
  'Weigh in': {
    early: ['Weigh in. Ten seconds, then forget about it.', 'The scale first, coffee after.', 'Weigh in. One number says nothing. A month of them does.', 'Step on the scale, write it down, step off.', 'The scale has no opinion. Weigh in.', 'Today’s weight is only a dot on a line. Weigh in.'],
    day: ['Weigh in. It still counts now, just a bit less exact.', 'Weigh in. Late is fine. It is one dot of many.', 'The scale does not mind the hour. Weigh in.'],
    late: ['Weigh in. It still counts now, just a bit less exact.', 'Weigh in, or put the scale where you trip over it tomorrow.', 'Weigh in tonight, and tomorrow before breakfast.'],
  },
  'Log food': {
    any: ['Log food. Thirty seconds, while you still remember.', 'Log food. A rough guess beats no number.', 'Log food. One thing is a start.', 'I do not judge food. I only count it. Log food.', 'Your plan learns from the food you log. Give it today.'],
    early: ['Log food. The same breakfast as last time is one tap.'],
  },
  Protein: {
    day: ['Protein is a whole-day job. Put some in the next meal.', 'Protein: some at lunch, and the evening is easy.', 'Think about Protein before you cook, not after.'],
    any: ['Protein. Eggs, tuna, chicken, skyr. Pick one.'],
  },
  Macros: { any: ['Macros are a whole-day job. One meal at a time.', 'Macros: plan the last meal, and the rest fits around it.'] },
  Creatine: { any: ['Creatine. One scoop, one glass, ten seconds.', 'Creatine is the easiest tick of the day.', 'Creatine works by the month, not by the day. So, every day.', 'Creatine next to the kettle, and nobody has to remind you.', 'Creatine. It takes longer to read this.'] },
  Gym: { any: ['Gym. Shoes on, the rest follows.', 'Gym. Go badly if you have to, but go.', 'Gym. The first set is the hardest one to start.', 'The bag, the shoes, the door. Gym.', 'Gym. A short one is still one.', 'Nobody at the gym knows what kind of day you had. That helps.'] },
  Cardio: { any: ['Cardio. Slow counts.', 'Cardio. Put something good in your ears and go.', 'Cardio. Ten minutes out, ten minutes back.', 'Cardio does not have to be running.'] },
  '10,000 steps': { any: ['10,000 steps. Take the next call walking.', 'Steps. Get off one stop early.', 'Steps are the only thing on the list you can do on the phone. With someone.', 'Go round the block. The steps add up.'] },
  Stretch: { any: ['Stretch. The floor is free.', 'Stretch, slowly. The only race you win by being slow.', 'Stretch while something plays. Nobody said it had to be pure.'] },
  '3L of water': { any: ['Water. The next glass, not all three litres.', 'Fill the bottle now. Water is mostly remembering.', 'Water. Half of it is having it in front of you.', 'A glass of water before the next thing.'], late: ['Water: a glass or two, but not right before bed.'] },
  Read: { any: ['Read. One page counts.', 'The book is where you left it. Read.', 'Read one page. If you stop there, fine.', 'Read. The phone will still be there after.', 'Read. Put the book on the pillow, so it is in the way.', 'Read. No likes, no comments, just a page.'] },
  Meditate: { any: ['Meditate. Sit down and breathe. There is nothing to win.', 'Meditate. A bad one counts as much as a good one.', 'Meditate. Nobody can reach you for a few minutes.', 'Meditate. Your head may be loud. That is allowed.'] },
  Skincare: { early: ['Skincare, the morning half.', 'Skincare. Face first, phone after.'], any: ['Skincare. Two minutes with a mirror.', 'Skincare. The sink is right there.'], late: ['Skincare, then bed. In that order.'] },
  'Sleep 7+ h': { any: ['How did you sleep? Tell me, and Sleep 7+ h ticks itself.', 'Log last night on Today. Sleep 7+ h does the rest.', 'Sleep 7+ h is waiting for one answer: when did you go to bed?'] },
  'Sleep schedule': { any: ['Sleep schedule. The body likes boring hours.'], late: ['Sleep schedule: start by plugging the phone in.'] },
  'No phone in bed': { any: ['No phone in bed. Tonight it sleeps somewhere else.', 'No phone in bed. Leave it where you have to stand up for it.'] },
  'Phone out of the room': { any: ['Phone out of the room. Yes, me too. I will manage.'] },
  'No late screens': { any: ['No late screens. That includes this one.'] },
  'Phone-free morning': { any: ['Phone-free morning. You are holding one. Put me down.'] },
  Vitamins: { any: ['Vitamins. Water, swallow, done.', 'Vitamins. With breakfast you will not forget.'] },
  'Omega-3': { any: ['Omega-3. Two seconds and a glass of water.'] },
  Language: { any: ['Language. Say one sentence out loud, even a bad one.', 'Language. Ten words today is a lot by summer.'] },
  Study: { any: ['Study. Open the page. Only that. Then see.', 'Study. Phone in the other room, book in this one.', 'Study. The first ten minutes are the whole fight.'] },
  Journal: { any: ['Journal. One honest line is a page.', 'Journal. Nobody else reads it.'] },
  'Daily win': { any: ['Daily win. Small ones are allowed.'] },
  '3 good things': { any: ['3 good things. Coffee can be one.'] },
  'Make the bed': { any: ['Make the bed. Tonight you will find it made.'] },
  'Tidy up': { any: ['Tidy up. One corner, not the house.'] },
  'Plan tomorrow': { any: ['Plan tomorrow. Three lines, then it can leave your head.'] },
  'Cold shower': { any: ['Cold shower. The worst part is the tap.'] },
  'Get outside': { any: ['Get outside. The sky is a different colour today. Check.'] },
  'Talk to someone': { any: ['Talk to someone. A voice message counts.'] },
  'Brush teeth': { any: ['Brush teeth. Two minutes, and nobody complains.'] },
  Floss: { any: ['Floss. I know. Do it anyway.'] },
  Shower: { any: ['Shower. Everything is a bit better after one.'] },
};
/** Habits that take the whole day (or are about not doing something): no "get it out of the way early" for these. In the
 * evening there can still be time for the ones you do. */
const ALL_DAY = new Set(['Protein', 'Macros', '3L of water', '10,000 steps'].map(nameKey));
export const isAllDay = (habit, evening) => /^(no|low|less) /i.test(habit.name) || (!evening && ALL_DAY.has(nameKey(habit.name)));

const BY_KEY = new Map(Object.entries(HABIT_LINES).map(([name, lines]) => [nameKey(name), lines]));

const SHORT_NIGHT = 6 * 60;

/** What the numbers say about it right now, in the lines: always true, because it is worked out from them. */
function numbers(state, habit, now) {
  const day = dayKey(now);
  const out = [];
  const key = nameKey(habit.name);
  if (key === nameKey('Protein') && state.nutrition?.goal) {
    const eaten = state.body?.food?.[day]?.protein ?? 0;
    const left = Math.round(foodTargets(state, day).protein - eaten);
    if (eaten > 0 && left > 0 && left < 1000) {
      out.push(`${left} g of protein to go. ${left <= 25 ? 'One shake does it.' : left <= 50 ? 'One proper dinner does it.' : 'A dinner and a shake.'}`);
      if (nowHHMM(now) >= '17:00') out.push(`Protein: ${Math.round(eaten)} g so far, ${left} to go.`);
    }
  }
  if (isGym(habit)) {
    const slept = sleepMinutes(state.sleep?.[day]);
    // A short night is the one case where "go anyway" is bad advice (see sleepVerdict).
    if (slept != null && slept < SHORT_NIGHT) return { only: [`You slept ${fmtDuration(slept)}. Gym if you want, but go light.`, `Gym on ${fmtDuration(slept)} of sleep: lighter weights, two reps in the tank.`] };
    const program = activeProgram(state.training);
    const next = program?.days?.find((d) => d.id === nextDay(state.training, program, day))?.name;
    if (next) out.push(`Gym. ${next} is next.`);
    const times = timesOf(habit);
    if (times < 7) {
      const { count } = weekOf(state, habit, day);
      if (count > 0) out.push(`Gym: ${count} of ${times} this week.`);
    }
  }
  return { out };
}

/** The lines that fit this habit now; empty for one the app doesn't know. */
export function habitLines(state, habit, now) {
  const time = nowHHMM(now);
  const lines = BY_KEY.get(nameKey(habit.name));
  const { only, out = [] } = numbers(state, habit, now);
  if (only) return only;
  if (!lines) return out;
  if (time < '05:00') return [...out, ...(lines.any ?? [])]; // still up after midnight: neither morning nor evening
  const hour = time < '12:00' ? lines.early : time < '17:00' ? lines.day : lines.late;
  return [...out, ...(hour ?? []), ...(time < '12:00' && !lines.early ? (lines.day ?? []) : []), ...(lines.any ?? [])];
}
