/**
 * One short tip a day on the plan card: training, food and sleep, matched to the phase.
 * `phases` limits a tip to some phases; without it the tip fits any phase.
 */
import { daysBetween } from './dates';

export const TIPS = [
  { text: 'Creatine works by being taken every day, not by timing. 3–5 g, any time.' },
  { text: 'Weigh in after the toilet, before food or drink. Same conditions every day, or the trend lies.' },
  { text: 'One bad weigh-in means nothing. The 7-day average is what the plan reads.' },
  { text: 'Spread protein over 3–5 meals: about 0.4 g per kg each time.' },
  { text: 'A shake of whole milk, oats, whey and a banana is about 800 kcal and takes two minutes.', phases: ['build'] },
  { text: 'Struggling to eat enough? Drink some of your calories: milk, juice, smoothies.', phases: ['build'] },
  { text: 'Peanut butter, olive oil and nuts add calories without filling you up.', phases: ['build'] },
  { text: 'In the bulk, gaining 0.4–0.5 kg a week is right. Faster is mostly fat.', phases: ['build'] },
  { text: 'Hungry on the cut? Volume foods: vegetables, potatoes, skyr, lean meat.', phases: ['cut'] },
  { text: 'On the cut, keep the weights heavy. Lifting heavy is what tells your body to keep the muscle.', phases: ['cut'] },
  { text: 'Protein goes up in the cut: it protects muscle while you eat less.', phases: ['cut'] },
  { text: 'Losing more than 0.5 kg a week on the cut costs muscle. Slow is the goal.', phases: ['cut'] },
  { text: 'Maintenance is practice: eat close to the same each day and keep training.', phases: ['maintain'] },
  { text: 'Summer is for holding the shape you built. Keep the habits, relax the precision.', phases: ['maintain'] },
  { text: 'Leave 1–3 reps in the tank on most sets. Failure every set slows recovery.' },
  { text: 'Beat last time: one more rep or a little more weight. That is the whole game.' },
  { text: 'Rest 2–3 minutes on big lifts. Short rests make you weaker on the next set.' },
  { text: 'Control the way down: 2–3 seconds on the lowering part of each rep.' },
  { text: 'Warm up with lighter sets of the first lift, not with 20 minutes of cardio.' },
  { text: 'Full range of motion builds more muscle than heavy half-reps.' },
  { text: 'Log every set. What gets written down gets beaten.' },
  { text: 'Stuck on a lift for three sessions? Check food and sleep before changing the program.' },
  { text: '10–20 hard sets per muscle per week is the range that grows muscle.' },
  { text: 'Walking 8–10k steps helps recovery and appetite, and barely touches your gains.' },
  { text: 'Sleep is when muscle is built. 7–9 hours beats any supplement.' },
  { text: 'Screens off 30 minutes before bed: the light keeps your brain awake.' },
  { text: 'Same wake-up time every day, weekends too. It makes falling asleep easier.' },
  { text: 'Caffeine stays in your body for hours. None after 15:00 if you want to sleep.' },
  { text: 'A cool, dark room sleeps better. Around 18 °C is ideal.' },
  { text: 'Bad night? Train anyway, but stop 1–2 reps earlier than usual.' },
  { text: 'Drink water through the day: pale yellow is the goal.' },
  { text: 'Salt is not the enemy when you train: it helps your pump and your performance.' },
  { text: 'Carbs before training give you energy; protein after helps recovery. Both matter less than the daily total.' },
  { text: 'Fruit and vegetables every day: fibre and vitamins help digestion on big calories.' },
  { text: 'Meal prep twice a week and logging food becomes a copy-and-paste job.' },
  { text: 'Missing a day is normal. Missing two is how habits die. Never miss twice.' },
  { text: 'Make the first habit of the day the easiest one. Momentum does the rest.' },
  { text: 'Motivation follows action. Start for two minutes and see.' },
  { text: 'Compare yourself with last month, not with someone else’s highlight reel.' },
  { text: 'Progress photos every 2 weeks, same light, same pose. The mirror lies day to day.' },
];

/** Today's tip: a different one each day, from the tips that fit the phase. */
export function tipFor(day, phaseKey) {
  const fits = TIPS.filter((t) => !t.phases || t.phases.includes(phaseKey));
  const n = daysBetween('2026-01-01', day);
  return fits[((n % fits.length) + fits.length) % fits.length].text;
}
