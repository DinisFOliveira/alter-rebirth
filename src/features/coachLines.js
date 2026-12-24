/**
 * What your alter says when it speaks first, as your coach: on its card and in notifications. The tone follows your level,
 * like its lines when you tap it (alterLines.js): 0 hard (levels 1 to 3), 1 firm (4 to 6), 2 on your side (7 to 10).
 * {habit}, {time} and {now} are filled in.
 */
import { parseDay } from './dates';

export const toneOf = (level) => (level <= 3 ? 0 : level <= 6 ? 1 : 2);

export const COACH = {
  // You gave a time.
  promised: [
    ['{time}. I will be watching.', '{time}. Do not make me come and find you.', 'Fine. {time}. Your word, not mine.'],
    ['{time}. I will hold you to it.', 'Deal. {habit} at {time}.', '{time} it is. I do not forget.'],
    ['{time}. I trust you.', '{habit} at {time}. It is a date.', 'Good. See you at {time}.'],
  ],
  // The time came.
  due: [
    ['It is {time}. {habit}. You said so yourself.', '{time}. Now we see what your word is worth. {habit}.', 'Time is up. {habit}. No new stories.'],
    ['It is {time}. {habit}, as agreed.', 'You picked {time} for {habit}. Here we are.', '{habit}. This is the moment you chose.'],
    ['{time}, like you said. {habit} and you are free.', 'I am back. {habit}, together, now.', 'You said {time}. I know you meant it. {habit}.'],
  ],
  // It went by.
  broken: [
    ['You said {time}. It is {now}. So?', '{habit} at {time}, you said. I am not laughing.', 'Your word lasted until {time}. Fix it.'],
    ['You said {time}. It is {now} and {habit} is still open.', '{time} came and went. {habit} did not happen. Yet.', 'We had a deal: {habit} at {time}. There is still today.'],
    ['{time} slipped by. It happens. {habit} now?', 'We said {time}. Still time for {habit}.', 'I kept your place. {habit} is waiting.'],
  ],
  // You kept it.
  kept: [
    ['You kept your word. Interesting.', 'Said and done. Do it again.'],
    ['Said it, did it. That is how it starts.', 'Your word is worth something.'],
    ['Exactly like you said. I am proud of you.', 'You keep your promises. That is rare.'],
  ],
  // You say no: what got in the way?
  why: [
    ['No? Then tell me what got in the way.', 'And the reason is?'],
    ['All right. What got in the way?', 'Not today, then. What happened?'],
    ['That is fine. What got in the way?', 'Tell me what made it hard.'],
  ],
  // The answers.
  forgot: [['Then I will not let you forget. Every day at {time}.'], ['Then I remind you, every day at {time}.'], ['Easy to fix. I will remind you every day at {time}.']],
  time: [['There was time. It went somewhere else. Tomorrow it goes first.'], ['Then tomorrow it goes first, before the day fills up.'], ['Some days are full. Tomorrow we do it first.']],
  phone: [['Of course it was. Phone in another room, ten minutes, {habit}.'], ['Honest, at least. Put it in another room for ten minutes. {habit} first.'], ['It gets everybody. Leave it in another room for ten minutes, and then {habit}.']],
  ill: [['Then rest. Today asks nothing of you.'], ['Then today asks nothing of you. Drink water, sleep.'], ['Then we rest. Getting better is the only habit today.']],
  mood: [['Nobody asked how you feel. Five minutes. Go.'], ['You do not need to feel like it. Do five minutes, then stop if you want.'], ['I know. Start with five minutes. You can stop after that.']],
  much: [['Then stop pretending. Fewer promises, and keep them.'], ['Fewer promises you keep beat many you do not.'], ['Then let us carry less for a while. That is not giving up.']],
  // Nothing left today.
  over: [
    ['Done. All of it. Now get off this phone.', 'Nothing left here. Go live, or sleep.'],
    ['Everything is done. Close me.', 'That was today. Put the phone down.'],
    ['You did it all. Go and enjoy the evening.', 'Nothing left to do here. Good night, champion.'],
  ],
  // Daily notifications.
  weigh: [
    ['Scale. Before breakfast. Now.', 'Numbers do not lie. Step on it.', 'You are up. The scale is waiting.', 'Afraid of a number? Weigh in.', 'No scale, no plan. Only wishes.', 'Up. Bathroom. Scale. In that order.'],
    ['Morning. Weigh in before you eat.', 'One number, ten seconds. Go.', 'Start the day with the truth: the scale.', 'Up or down, today’s number does not matter. Having it does.', 'The scale first, coffee after.', 'Ten seconds now, a straight line later.'],
    ['Good morning. Quick stop at the scale?', 'New day. Weigh in and forget about it.', 'One small win before breakfast: weigh in.', 'Whatever it says, you are fine. Weigh in.', 'Morning. The scale, then the day.', 'It is only a dot on a line. Add today’s.'],
  ],
  train: [
    ['The gym is open. What is your excuse today?', 'The bar does not care how tired you are. Go.', 'You skip, someone else does not. Bag. Shoes. Out.', 'The sofa never built anything.', 'You wanted this body. Go and get it.', 'Tired? Good. Go anyway.'],
    ['Gym time. Beat last time by one rep.', 'Shoes on. The rest follows.', 'An hour from now you will be glad you went.', 'You do not have to feel ready. You have to show up.', 'Bad workouts count too. Skipped ones do not.', 'Your usual hour. Your usual place. Go.'],
    ['Time to train. You know how good you feel after.', 'Your numbers are waiting to be beaten.', 'Let us go. One more brick in the wall.', 'This is who you are now. Off we go.', 'I packed the motivation. You bring the bag.', 'Best hour of the day. Come on.'],
  ],
  eat: [
    ['You eat like you do not want to grow.', 'Plate. Again. You are far behind.', 'Muscle is not made of air. Eat.'],
    ['Far behind on food today. Fix it with one big meal.', 'You trained for this. Now feed it.', 'Still a lot to eat. A shake is the quick way.'],
    ['We are short on food today. A big shake solves most of it.', 'Feed the work you did. One more meal.', 'A little more on the plate tonight.'],
  ],
  food: [
    ['What did you eat? Write it down. All of it.', 'If it is not logged, you are guessing.', 'Hiding something? Log your food.', 'An empty diary. Did you fast, or did you forget?', 'The plan is blind today. Log your food.', 'Even the bad meal. Above all the bad meal.'],
    ['Log today while you still remember it.', 'Thirty seconds: what did you eat?', 'Close the food for today.', 'A rough guess beats an empty day.', 'Same breakfast as always? One tap copies it.', 'Your plan learns from this. Log today.'],
    ['Quick one: today’s food.', 'Shall we close the plate for today?', 'Log it now, and the evening is yours.', 'No judging. Only numbers. What did you eat?', 'It does not have to be exact. It has to be there.', 'Tell me what was for lunch.'],
  ],
  review: [
    ['Look back at today. Honestly, this time.', 'One minute. How was it really?', 'Answer for your day.', 'Who ran today, you or the phone?', 'Say it out loud: was today good enough?', 'Close the day. Do not just let it end.'],
    ['How did today go? One minute.', 'Look back before you look away.', 'Two taps, and today is closed.', 'What would you do again tomorrow?', 'Mood, energy, done.', 'A day you look back on teaches you something.'],
    ['Tell me about your day.', 'How are you, really? One minute.', 'Let us close the day together.', 'What was the good part?', 'Good or bad, I want to hear it.', 'You did today. Now let it go.'],
  ],
  // An hour nobody asked for: only while things are slipping.
  push: [
    ['{habit}. You have been letting it slide. I noticed.', 'Another day, same story? {habit}. Prove me wrong.', 'I am back. So is {habit}.', '{habit}. The longer you wait, the more I write.'],
    ['This week needs a turn. Start with {habit}.', '{habit}, now, and the day changes.', 'Do not wait for tonight. {habit}.', 'One thing: {habit}. Only that.'],
    ['Let us not lose this week. {habit}?', 'One small step back on track: {habit}.', 'You have come back before. {habit} first.', 'I would rather nag you than lose you. {habit}.'],
  ],
  // The last one of the day.
  last: [
    ['Last call: {habit}. After that it is a zero.', 'The day is dying and {habit} is still open.', 'Now or not at all. {habit}.'],
    ['Last call for today: {habit}.', 'Before you put the phone down: {habit}.', 'There is still time for {habit}. Barely.'],
    ['One last thing before you rest: {habit}.', '{habit}. Do not leave it for tomorrow.', 'You can still save today. {habit}.'],
  ],
  // One part of life goes well while another is out of hand. {good} and {bad} are its areas, {note} is the number.
  uneven: [
    ['{good}, strong. {bad}? {note}. Embarrassing.', 'Nice {good}. Shame about {bad}: {note}.', 'You hide behind {good}. Look at {bad}: {note}.'],
    ['It goes well with {good}. Not with {bad}: {note}.', 'Strong on one side only. {bad}: {note}.', 'You know how to do {good}. Use it on {bad}: {note}.'],
    ['I love what you do with {good}. {bad} needs you now: {note}.', 'You have {good} under control. Give {bad} some of that: {note}.', 'Nobody walks on one leg. {bad}: {note}.'],
  ],
};

const DAY = 24 * 60 * 60 * 1000;
const spread = (text) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);

/** A line for a day: always the same one that day, never the one of the day before. `slot` tells several of one day apart. */
export function coachLine(key, tone, day, fill = {}, slot = 0) {
  const lines = COACH[key][tone];
  const n = Math.round(parseDay(day).getTime() / DAY) + spread(key) + slot;
  return fillIn(lines[n % lines.length], fill);
}

export const fillIn = (line, fill) => line.replace(/\{(\w+)\}/g, (all, k) => fill[k] ?? all);
