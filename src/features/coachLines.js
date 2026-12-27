/**
 * What your alter says when it speaks first, as your coach: on its card and in notifications. The tone follows your level,
 * like its lines when you tap it (alterLines.js): 0 dry (levels 1 to 3), 1 firm (4 to 6), 2 on your side (7 to 10), and 3
 * gentle, on heavy days, whatever the level. Dry is about the excuse, never about you, your body or your food.
 * {habit}, {time} and {now} are filled in. A habit can be one thing or many ("Vitamins"): no verb that only fits one.
 */
import { isHeavy } from './alterLines';
import { parseDay } from './dates';
import { pressure } from './guide';

export const toneOf = (level) => (level <= 3 ? 0 : level <= 6 ? 1 : 2);

/** The tone for a day: gentle when it is heavy, and never the dry one while everything is slipping: that hasn't helped. */
export function toneFor(state, level, today) {
  if (isHeavy(state, today)) return 3;
  return pressure(state, today) === 2 ? Math.max(1, toneOf(level)) : toneOf(level);
}

/** The lines of a tone and the ones all of them share, one of each in turn. */
const mix = (all, ...tones) => tones.map((own) => Array.from({ length: Math.max(own.length, all.length) }, (_, i) => [own[i], all[i]]).flat().filter(Boolean));

export const COACH = {
  // You gave a time. It stays on the card until then, so it says what and when.
  promised: [
    ['{habit} at {time}. I heard you.', '{habit}, {time}. Your word, not mine.', '{time}: {habit}. I will be there.'],
    ['{habit} at {time}. I remember.', 'Deal. {habit} at {time}.', '{time} it is. {habit}.'],
    ['{habit} at {time}. It is a date.', 'See you at {time}. {habit}.', '{habit} at {time}. Go enjoy the time until then.'],
  ],
  // The time came.
  due: [
    ['It is {time}. {habit}. You said so yourself.', '{time}. {habit}. Here I am.', 'Time is up. {habit}.'],
    ['It is {time}. {habit}, as agreed.', 'You picked {time} for {habit}. Here we are.', '{habit}. This is the moment you chose.'],
    ['{time}, like you said. {habit}?', 'I am back. {habit}, together, now.', 'You said {time}, so here I am. {habit}.'],
  ],
  // It went by.
  broken: [
    ['You said {time}. It is {now}. {habit}?', 'We had {time} for {habit}. Pick another time, or do it now.', '{time} came and went. Still here: {habit}.'],
    ['You said {time}. It is {now}. Still open: {habit}.', '{time} went by without {habit}. There is still today.', 'We said {habit} at {time}. Now, or a new time?'],
    ['{time} slipped by. It happens. {habit} now?', 'We said {time}. Still time for {habit}.', 'I kept your place. {habit}, when you are ready.'],
  ],
  // You kept it.
  kept: [
    ['You said it and you did it. Noted.', 'Said and done. Do it again.', 'So your word is good. I will remember that.'],
    ['Said it, did it. That is how it starts.', 'Your word is worth something.', 'You said a time and kept it. Clean.'],
    ['Exactly like you said. I am proud of you.', 'You kept your word. That is rare.', 'Said, done. I never doubted it. Almost never.'],
  ],
  // You say no: what got in the way?
  why: [
    ['All right. What got in the way?', 'Fine. And the reason?', 'No, then. What was it?'],
    ['All right. What got in the way?', 'Not today, then. What happened?', 'What made it hard today?'],
    ['That is fine. What got in the way?', 'Tell me what made it hard.', 'No problem. What was it?'],
  ],
  // The answers.
  forgot: [['Then I will not let you forget. Every day at {time}.', 'My job, then. Every day at {time}.'], ['Then I remind you, every day at {time}.', 'Easy. A nudge every day at {time}.'], ['Easy to fix. I will remind you every day at {time}.', 'Let me hold that one for you. Every day at {time}.']],
  time: [['Then tomorrow it goes first.', 'Tomorrow, before the day fills up. I will be there.'], ['Then tomorrow it goes first, before the day fills up.', 'Full days happen. Tomorrow it goes first.'], ['Some days are full. Tomorrow we do it first.', 'It happens. Tomorrow it gets the first hour.']],
  phone: [['It is good at that. Put it in another room for ten minutes. {habit}.', 'Phone in another room, ten minutes, {habit}.'], ['Honest, at least. Put it in another room for ten minutes. {habit} first.', 'Ten minutes without it are enough for {habit}.'], ['It gets everybody. Leave it in another room for ten minutes, and then {habit}.', 'Mine would too. Ten minutes in another room, then {habit}.']],
  ill: [['Then rest. Today asks nothing of you.', 'Bed. That is the whole plan.'], ['Then today asks nothing of you. Drink water, sleep.', 'Rest. The list can wait.'], ['Then we rest. Getting better is the only habit today.', 'Get well. I will keep everything as it is.']],
  mood: [['Fair. Do five minutes without feeling like it. Then you may stop.', 'You do not have to feel like it. Five minutes.'], ['You do not need to feel like it. Do five minutes, then stop if you want.', 'Nobody feels like it. Five minutes, then decide.'], ['I know. Start with five minutes. You can stop after that.', 'Then do a small one. Five minutes, and I will not say another word.']],
  much: [['Then fewer promises, and keep them.', 'Carry less, then. I mean it.'], ['Fewer promises you keep beat many you do not.', 'Then the list is wrong, not you. Take something off it.'], ['Then let us carry less for a while. That is not giving up.', 'The list should fit you, not the other way round.']],
  // Nothing left today.
  over: [
    ['Done. All of it. Now get off this phone.', 'Nothing left here. Go live, or sleep.'],
    ['Everything is done. Close me.', 'That was today. Put the phone down.'],
    ['You did it all. Go and enjoy the evening.', 'Nothing left to do here. Good night.'],
  ],
  // Daily notifications.
  weigh: mix(
    ['The scale first, coffee after.', 'One number, one dot on a line. Weigh in.', 'Today’s number does not matter. Having it does.', 'Weigh in before breakfast, then forget about it.', 'Up, bathroom, scale. In that order.', 'It is only a measurement. Weigh in.', 'Weigh in while you are half asleep. It is easier.', 'One number says nothing. A month of them does.'],
    ['Scale. Before breakfast.', 'You are up. The scale is waiting.', 'No speech at this hour. Weigh in.', 'Step on it. It does not bite.'],
    ['Morning. Weigh in before you eat.', 'One number, ten seconds. Go.', 'The plan needs one number from you. Weigh in.', 'Ten seconds now, a straight line later.'],
    ['Good morning. Quick stop at the scale?', 'New day. Weigh in and forget about it.', 'Whatever it says, you are fine. Weigh in.', 'Morning. The scale, then the good part.']
  ),
  train: mix(
    ['Training day. Shoes first.', 'The first set is the hardest one to start.', 'A short workout is still a workout.', 'Go badly if you have to. But go.', 'Nobody there knows what kind of day you had. That helps.', 'You do not have to feel ready.', 'The bag, the shoes, the door.', 'An hour from now it is behind you.'],
    ['The gym is open. So is the door.', 'The sofa never spotted anyone.', 'Gym. Now would be good.', 'I am already there. Where are you?'],
    ['Gym time. Beat last time by one rep.', 'Shoes on. The rest follows.', 'Bad workouts count. Skipped ones do not.', 'Training day. Keep it simple and go.'],
    ['Time to train. One more brick in the wall.', 'Let us go. I like this part.', 'Your numbers are waiting to be beaten.', 'Best hour of the day. Come on.']
  ),
  // A training day after a short night. {slept}: how long it was.
  tired: [
    ['You slept {slept}. Go light, or go tomorrow.', '{slept} of sleep. Two reps in the tank today.'],
    ['Short night: {slept}. Go light, two reps in the tank.', 'You slept {slept}. A light one today, and bed early.'],
    ['You slept {slept}. An easy one today is a good one.', 'After {slept} of sleep, light counts. So does resting.'],
  ],
  // {left}: how many kcal, in the bulk.
  eat: [
    ['About {left} kcal to go. A big shake does most of it.', '{left} kcal still open. One more plate.', 'You trained for this. {left} kcal to feed it.'],
    ['About {left} kcal still to eat. Fix it with one big meal.', 'Still {left} kcal. A shake with milk and oats is the quick way.', '{left} kcal to go. Rice, eggs, done.'],
    ['We are {left} kcal short today. A big shake solves most of it.', 'Feed the work you did. About {left} kcal to go.', 'A little more on the plate tonight: about {left} kcal.'],
  ],
  food: mix(
    ['Log today while you still remember it.', 'Thirty seconds: what did you eat?', 'A rough guess beats no number.', 'It does not have to be exact. It has to be there.', 'No judging. Only numbers.', 'Your plan learns from this. Log today.', 'Dinner done? Write it down and forget it.', 'Close the food for today.'],
    ['Food log. Then you are free.', 'If it is not written down, I have to guess.', 'The food log has a hole in it. Fill it.', 'Write it down. No comments from me.'],
    ['Finish the food log while it is fresh.', 'Good days and odd days both go in.', 'One last thing for the plan: today’s food.', 'Half a minute for the food log.'],
    ['Quick one: today’s food.', 'What was the best thing you ate today? Log that one first.', 'Log it now, and the evening is yours.', 'Shall we write down today’s food?']
  ),
  review: mix(
    ['How was today? One minute.', 'Two taps, and today is closed.', 'What would you do again tomorrow?', 'What was the good part?', 'Good or bad, I want to hear it.', 'Look back before you look away.', 'Mood, energy, done.', 'Before the day goes: how was it?'],
    ['Report. How was today?', 'One minute. How was it really?', 'Who ran today, you or the phone?', 'Close the day. Do not just let it end.'],
    ['Close today before you open tomorrow.', 'One honest minute about today.', 'A day you look back on teaches you something.', 'What got in the way today? Write it down.'],
    ['Tell me about your day.', 'How are you, really? One minute.', 'Let us close the day together.', 'You did today. Now let it go.']
  ),
  // An hour nobody asked for: only while things are slipping.
  push: mix(
    ['One thing: {habit}. Only that.', 'This week can still turn. {habit}.', 'Start small: {habit}.', 'Do not wait for tonight. {habit}.', 'Forget the rest of the list. {habit}.', 'One tick and you are moving: {habit}.', 'Yesterday does not matter. {habit}.', 'Good moment for {habit}.', 'If today had one job, it is {habit}.', 'Small and now beats big and later. {habit}.', 'Where were we? {habit}.', '{habit}. You will not regret that one.'],
    ['Me again, about {habit}.', '{habit}. I will keep asking.', 'Same question as always: {habit}?', 'Prove me wrong. {habit}.', 'I have all day. You do not. {habit}.', 'Still here. Still {habit}.', 'You can ignore me. I will still ask for {habit}.', 'Surprise me. {habit}.'],
    ['This week needs a turn. Start with {habit}.', 'A week turns on one day. {habit}.', 'Back to basics: {habit}.', 'Put me down after this. {habit}.', 'Stand up first. Then {habit}.', 'No big plan. {habit}.', 'Do not fix the whole week. Only this: {habit}.', 'There is a gap in your day somewhere. Put {habit} in it.'],
    ['Let us not lose this week. {habit}?', 'One small step back on track: {habit}.', 'I would rather nag you than lose you. {habit}.', 'Still on your side. {habit}?', 'Come on. {habit}, and I go quiet.', 'It does not have to be a good day for {habit}.', 'Hey. {habit}. That is the whole message.', 'You and me, five minutes from now: {habit}.']
  ),
  // Under the name of a habit you asked to be reminded of: on good weeks and bad ones, so it never says how the week goes.
  own: mix(
    ['Small and now beats big and later.', 'You will not regret this one.', 'Good moment for it.', 'The first minute is the hard one.', 'Now, and it is off your mind.', 'No thinking needed.', 'Tomorrow you will be glad you did.', 'If today had one job, this is it.'],
    ['I will keep asking.', 'Same question as always.', 'Prove me wrong.', 'You can ignore me. It stays open anyway.', 'I have all day. You do not.', 'Surprise me.'],
    ['No big plan. Only this.', 'Put me down after this.', 'One thing at a time. This one.', 'This is how it adds up.', 'Stand up first. The rest follows.', 'Another brick in the wall.'],
    ['Come on. This, and I go quiet.', 'You and me, now.', 'It does not have to be a good day for this.', 'Still on your side.', 'One small step. I count them all.', 'I like this one.']
  ),
  // The last one of the day.
  last: mix(
    ['Still open today: {habit}.', 'There is still time for {habit}.', 'Before the phone goes down: {habit}.', 'The day closes soon. You can still make it: {habit}.', 'Last call for today: {habit}.', 'One last look: {habit}.', 'Not over yet: {habit}.', 'Today still has room for {habit}.'],
    ['Midnight does not wait. {habit}.', '{habit}. After midnight it is too late.', 'The clock is winning. {habit}.', 'Tick tock. {habit}.'],
    ['Finish the page: {habit}.', 'You still have today. {habit}.', '{habit}, and the day is complete.', 'Close it properly: {habit}.'],
    ['One last thing before you rest: {habit}.', 'You can still save today. {habit}.', 'I left the light on for {habit}.', '{habit}, then good night.']
  ),
  // One part of life goes well while another is out of hand. {good} and {bad} are its areas ({Good} and {Bad} where they
  // start a sentence), {note} is the number. "Habits" is one of them: no verb that only fits one thing.
  uneven: [
    ['{Good}: strong. {Bad}: {note}.', 'Nice {good}. Now look at {bad}: {note}.', 'You hide {bad} behind {good}: {note}.', 'This week stands on {good}, not on {bad}: {note}.'],
    ['Going well: {good}. Less so, {bad}: {note}.', 'Strong on one side. {Bad}: {note}.', 'You know how to do {good}. Use it on {bad}: {note}.', 'The most to gain right now is in {bad}: {note}.'],
    ['{Good}: under control. {Bad} could use you: {note}.', 'Nobody walks on one leg. {Bad}: {note}.', 'I love what you do with {good}. {Bad} next: {note}.', 'Give {bad} some of what you give {good}: {note}.'],
  ],
};

/** For heavy days (a rough day, or low mood for days). What isn't here uses the warm one. */
export const GENTLE = {
  broken: ['{time} went by. That is all right. {habit}, or let it go today.'],
  kept: ['You kept your word on a hard day. That is a big thing.'],
  why: ['That is fine. What got in the way?', 'No problem at all. What was it?'],
  mood: ['That is allowed. Five minutes, or nothing today. Both are fine.'],
  weigh: ['Good morning. If you are up for it, weigh in. Breakfast either way.', 'Morning. The scale if you like, something to eat for sure.', 'Good morning. Start slowly today.', 'Morning. You do not have to weigh in today. Breakfast, though.', 'Good morning. Light, water, and then the rest.'],
  train: ['Training, only if it would do you good today. A walk is fine too.', 'If the gym is too much, go round the block. Air helps.', 'Move a little if you can. It does not have to be the gym.', 'A short walk would be plenty today.', 'No gym is fine today. A bit of air would be nice.'],
  food: ['Did you eat today? One line in the log is enough.', 'I hope you ate something good today. One line is enough.', 'Food log: one thing is plenty today.', 'Something warm tonight? One line in the log and you are done.', 'If cooking is too much, bread and eggs count. One line in the log.'],
  review: ['How are you tonight? Two taps are enough.', 'You do not have to write anything. Just tap how it was.', 'I would like to know how you are. Two taps.', 'However today was, it is nearly over. How are you?', 'Whatever kind of day it was, you can put it down here.', 'Was anything a little better today? Small counts.'],
  last: ['If you can: {habit}. If not, sleep. That helps more.', 'Only if today lets you: {habit}.', '{habit}, if there is anything left in you. If not, rest.', 'No need to finish the list. {habit}, if you feel like it.', 'The day may end with things still open. {habit}, or bed.'],
  own: ['Only if today lets you.', 'If you can. If not, rest.', 'A little counts too.', 'It can wait for a better day.'],
  // Instead of the one above while a rough day can still be called.
  offer: ['Too much today? Call it a rough day on Today, and nothing is lost.', 'Today can be a rough day. One tap on Today, and nothing is lost.'],
};

const DAY = 24 * 60 * 60 * 1000;
const spread = (text) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);

/** A line for a day: always the same one that day, never the one of the day before. `slot` tells several of one day apart. */
export function coachLine(key, tone, day, fill = {}, slot = 0) {
  const lines = (tone === 3 && GENTLE[key]) || COACH[key][Math.min(tone, 2)];
  const n = Math.round(parseDay(day).getTime() / DAY) + spread(key) + slot;
  return fillIn(lines[n % lines.length], fill);
}

export const fillIn = (line, fill) => line.replace(/\{(\w+)\}/g, (all, k) => fill[k] ?? all);
