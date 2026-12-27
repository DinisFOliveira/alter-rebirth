/**
 * What your alter says when you tap it. Every level has a voice of its own: at the bottom it is dry and has little
 * patience, and it gets warmer with every level you earn. The level counts, not the alter you wear. The hard ones are
 * hard on the excuse, never on you, your body or your food.
 *
 * `bed` at bedtime, `todo` while a habit is missing ({habit} is its name), `last` when that one is all your day still
 * needs, `done` when the day is perfect (extras may still be open, so it never says that everything is done).
 * Every line has to be true whenever it can come: what depends on the hour, the habit or your numbers is in PLAIN,
 * habitLines.js and alterFacts.js.
 */
import { stageIndexFor, wornStage } from './alter';
import { moment } from './alterFacts';
import { fmtDuration, minutesBetween, nowHHMM } from './clock';
import { dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { habitLines, isAllDay } from './habitLines';
import { kindOf } from './habitGoals';
import { isWeekly, whenOf } from './habitPresets';
import { spokenTips } from './habitTips';
import { weekOf } from './habitWeek';
import { habitsOn } from './pauses';
import { coreFor, coreHabitIds, isPerfectDay } from './program';
import { progression } from './progression';
import { isAsleep } from './sleep';
import { badDayAvailable, isVacation, lowMoodDays, timeOffNow } from './wellbeing';

export const VOICES = [
  // 1. Asleep, and not happy to be woken.
  {
    bed: ['Mmh. I was asleep. You should try it.', 'You wake me for this? Go to bed.', 'Zzz. What. No. Bed.', 'It is {time}. Even I know what that means.', 'Five more minutes? That is my line. Bed.', 'Put the light out. Good. Now the one in your hand.', 'Whatever it is, it can wait until we are both awake.'],
    todo: ['Mmh. {habit}. Then let me sleep.', 'Wake me when {habit} is done.', 'I had a dream. {habit} was done. It was only a dream.', 'One eye open. {habit}?', 'I heard something. Was that {habit}? No. It was the fridge.', '{habit}. Quietly, please.', 'Psst. {habit}. I am not getting up for it.', 'Five more minutes. For me, not for you. You have {habit}.'],
    last: ['Only {habit} left. Then I go back to sleep.', '{habit}, and nobody wakes me again today.', 'One thing between me and my pillow: {habit}.', 'The last one is {habit}. I can almost sleep.'],
    done: ['Huh. A perfect day. Maybe I will open one eye.', 'All of it? I must still be dreaming.', 'Good. Do that again tomorrow and I might wake up.', 'Fine. I am awake. Do not tell anyone.', 'A perfect day. I nearly sat up.'],
  },
  // 2. Cold and dry.
  {
    bed: ['You want to see goals like this? Pathetic.', 'It is {time}. Is this the plan? Really?', 'Nobody ever got strong by staring at a phone at {time}.', 'Bed. That was not a suggestion.', 'Dark room, cold pillow, no phone. In that order.', 'Tomorrow starts lying down. Go.', 'Nothing on there gets better after {time}.'],
    todo: ['Tapping me does not tick {habit}.', '{habit}. Not done. Shocking.', '{habit} is still open. I checked twice.', 'Nice tap. Now {habit}.', 'I would clap, but {habit} is still open.', 'You know what I am going to say. {habit}.', 'Not impressed yet. {habit}.', 'I had a compliment ready. Then I saw {habit}.'],
    last: ['One left: {habit}. I was about to say something nice.', '{habit}, and I will have nothing to complain about.', 'All that work, and you stop at {habit}?', 'One left. {habit}. Do not make me hope for nothing.'],
    done: ['A perfect day. Do not expect applause.', 'Fine. That was acceptable.', 'So you can do it. Good to know.', 'I looked for something to complain about. Nothing.', 'A perfect day. They say I should smile now. No.'],
  },
  // 3. A drill sergeant.
  {
    bed: ['Lights out. Now.', 'Soldiers sleep when they can. You can. Go.', 'It is {time}. Phone down, eyes shut. Move.', 'I stand guard tonight. You sleep. That is an order.', 'Report to your pillow.', 'Dismissed. That means bed.', 'New orders in the morning. None before that.'],
    todo: ['Next order: {habit}.', '{habit}. On your feet.', 'I am still waiting for {habit}. I have time.', 'This is a nice talk. {habit}.', 'Report back when {habit} is done.', '{habit}. Straight ahead.', '{habit} is still on the list. Lists get finished here.', 'No speech. {habit}. Go.'],
    last: ['One left: {habit}. Finish it.', '{habit}, then you are dismissed.', 'Last order of the day: {habit}.', 'The whole line is waiting for {habit}.'],
    done: ['Perfect day. At ease.', 'Orders carried out. I noticed.', 'Good work. Same again tomorrow.', 'Inspection passed. Do not get used to praise.', 'That is how it is done. Dismissed.'],
  },
  // 4. Hot-headed.
  {
    bed: ['A fire that never rests burns out. Bed.', 'I am cooling down for the night. So should you.', 'It is {time}! What are you still doing up?', 'Tomorrow needs heat. Save some.', 'Burn the day, not the night. Go to sleep.', 'Embers now. Flames in the morning.', 'I could argue all night. That is why you are going to bed.'],
    todo: ['You have the spark. Now use it on {habit}.', '{habit}. Light it up and be done.', 'I have no patience. You have {habit}.', '{habit}! Before I start without you.', 'I am already warm. {habit}?', 'Do not think about {habit}. Thinking is how it goes cold.', '{habit}, while it is hot.', 'I would run at {habit}. But that is me.'],
    last: ['One spark left: {habit}. Go!', 'So close I can feel the heat. {habit}!', '{habit}, and I can finally sit down.', 'One more and I get to be loud about it: {habit}.'],
    done: ['Now that is a fire. Keep it lit.', 'Perfect day! I knew it. I was loud about it too.', 'Ha! Perfect. Do it again tomorrow just to annoy me.', 'Look at that glow. That was you.', 'A day like this keeps me warm for a week.'],
  },
  // 5. Calm and exact.
  {
    bed: ['Discipline is also knowing when to stop. Sleep.', 'It is {time}. The day is finished. Let it be.', 'Nothing on that screen will matter in the morning.', 'One clean move: phone down, eyes closed.', 'Rest is part of the work. Do it properly.', 'Stop here. Here is a good place.', 'The day is closed. Do not open it again.', 'Sleep. It is the easiest thing you will do well.'],
    todo: ['One thing at a time. This one: {habit}.', '{habit} is still open. You know what to do.', '{habit}. No hurry, no delay.', 'Small and exact: {habit}.', 'Put everything else down. {habit}.', 'You do not have to want it. {habit}.', '{habit}. Then the next thing, and not before.', 'First {habit}. Then we talk.', 'Decide once. {habit}.'],
    last: ['One left: {habit}.', 'Only {habit} is open. Close it.', '{habit}, and the day is exact.', 'The last line of the page: {habit}.'],
    done: ['Perfect day. Clean work.', 'Precise. Repeat it tomorrow.', 'Nothing to correct today.', 'This is what it looks like when you decide something.', 'Good. No more words needed.', 'Exactly as planned. Those are rare.'],
  },
  // 6. Quiet and a little mysterious.
  {
    bed: ['Growth happens in the dark. Close your eyes.', 'It is {time}. Deep night, deep sleep.', 'You have come too far to lose it to a late night.', 'Listen. Nothing. That is what sleep sounds like.', 'The night does not need you. Rest.', 'Whatever you are looking for, it is not in there.', 'Let the day sink. It knows the way down.', 'I will be quiet now. Your turn.'],
    todo: ['{habit} is waiting. Quietly, but it is waiting.', 'I hear something unfinished. {habit}.', '{habit}. Slowly is fine.', 'Something is missing from today. It is called {habit}.', 'You came here looking for something. Try {habit}.', 'I say less these days. {habit}.', 'It is a small thing, {habit}. The small ones carry the rest.', 'Under all the noise there is {habit}.', 'I had a riddle for you. The answer is {habit}.'],
    last: ['{habit}, and the day goes still.', 'Only {habit} keeps this day awake.', 'One light is still out: {habit}.', 'Nearly silent. I can still hear {habit}.'],
    done: ['All calm. You did the work.', 'Quiet. That is what a perfect day sounds like.', 'Perfect day. Keep it to yourself and smile.', 'The day closed behind you without a sound.', 'Somebody new is coming up. I can see the outline.', 'I had something to say. You already did it.'],
  },
  // 7. Encouraging, and light.
  {
    bed: ['Even wings need to fold. Time for bed.', 'It is {time}. Tomorrow is easier from a pillow.', 'Sleep now. That is training too.', 'You carried enough today. Put it down and rest.', 'Nothing up here needs you until morning.', 'Land softly. Phone down.', 'I will fold first. Then you.', 'That is enough sky for one day. Good night.', 'Bed. We both fly better rested.'],
    todo: ['Up we go. {habit}.', 'You have done harder things than {habit}.', 'From up here {habit} looks very small.', 'Do not land yet. {habit} first.', '{habit} is a short flight. Go.', 'Some days are headwind. {habit} anyway.', 'A little lift: {habit}.', 'I will be right here. {habit}.', '{habit}, and I will stop hovering.', 'I like this part. {habit}, please.'],
    last: ['Almost there. {habit} and you are flying.', 'One more, and the whole day is yours: {habit}.', '{habit}, and then only sky.', 'I can see the end of the day from here. {habit}.', 'One thing on the ground still: {habit}.'],
    done: ['Perfect day. Enjoy the view.', 'That is how you stay in the air.', 'I am glad I get to be your alter.', 'What counts today is done. The rest is a gift.', 'You made it look light. It was not.', 'Look down for a second. You came from there.', 'Perfect day. I did a small loop.'],
  },
  // 8. On your side, and proud of it.
  {
    bed: ['Phone down. I have got the door.', 'I fight for you all day. Let us both rest.', 'It is {time}. You have nothing left to prove tonight.', 'We go again tomorrow. We go better with sleep.', 'Nobody wins anything at {time}. Bed.', 'Your side of the deal tonight: sleep.', 'Rest up. Tomorrow has no idea.', 'I will take the first watch. And the second.', 'We are not beating anyone tonight. Good night.'],
    todo: ['You and me against {habit}. Easy.', 'We do not leave {habit} behind.', 'If I could do it for you, I would. {habit}.', 'Two against one. {habit} has no chance.', 'Your move. {habit}.', '{habit}. I am already at the door.', 'Same team, next job: {habit}.', '{habit} is in the way. Go through it.', 'I already told everyone about {habit}. Do not ask who.', 'We have done worse than {habit} before breakfast.'],
    last: ['Only {habit} stands between us and a perfect day.', 'One left. {habit}, and we win today.', 'The last one is {habit}. I already told everyone you would.', '{habit}, and we can both stand down.', 'One more push: {habit}.'],
    done: ['Another day won. They are adding up.', 'We won today. Nobody clapped. I did.', 'That was us. Mostly you.', 'Perfect day. We make this look normal.', 'I would not want to be on the other side.', 'Perfect. I am telling everyone.', 'Good day to be on your team.'],
  },
  // 9. One step from the top.
  {
    bed: ["You are almost there. Don't lose track now, go to sleep!", 'One level left. It is won in bed tonight.', 'Good night. I will be unbearably proud in the morning.', 'It is {time}. You have seen enough of today.', 'You know what I am going to say. So, good night.', 'The view will still be here tomorrow.', 'Close your eyes. You have nowhere to be.', 'The hard part of tonight is putting this down. Go on.', 'Sleep well. That is all I have.'],
    todo: ['A small one, my friend: {habit}.', 'A crown is made of small things. {habit} is one.', 'Even up here there is {habit}.', 'From the outside nobody sees {habit}. I do.', '{habit}. You know the way by now.', 'I was going to say something about {habit}. There, said.', 'Somebody who came this far knows what to do about {habit}.', '{habit}, my friend. Then tell me about it.', 'It never stops being {habit}. That is the secret.', 'Nearly at the top, and still {habit}. I love that.'],
    last: ['So close. Just {habit}, and today is gold.', '{habit}, my friend. Then the day is yours.', 'Only {habit} left. You have been here before.', 'One small thing, one perfect day: {habit}.', '{habit}. And then you may be proud.'],
    done: ['A perfect day. You made it look easy.', 'Remember where you started? Look at you now.', 'The crown suits you.', 'Perfect. I have run out of advice.', 'People will call it talent. We know what it is.', 'A perfect day. I will remember this one.', 'You did not need me at all today. Good.'],
  },
  // 10. An old friend. You stay here for good, so it has the most to say.
  {
    bed: ['Good night, friend.', 'Sleep easy. There is nothing you need to fix tonight.', 'It is {time}. Be as kind to yourself as you are strong.', 'Same time tomorrow? Sleep well.', 'You can stop for today. It will keep.', 'This used to take me a whole speech. Good night.', 'Nothing good was ever decided at {time}.', 'The day was the day. Close it.', 'I will be here in the morning. I always am.', 'Nothing left to say that sleep does not say better.', 'Go on. I will turn the light off.'],
    todo: ['Whenever you are ready: {habit}.', 'No rush. {habit}, when you like.', '{habit} is still there. So am I.', 'I have a small wish. {habit}.', 'We could sit here. Or {habit}, and then sit here.', 'Tell me about your day. After {habit}.', 'Some things never change. {habit} is one. I like that.', 'I still enjoy saying it: {habit}.', '{habit}. You do not need the speech any more.', 'After all this time, it is still {habit}.', 'I will put the kettle on. {habit} is yours.', '{habit}. For old times.'],
    last: ['Only {habit} is left.', 'No rush. But {habit} would make today complete.', '{habit}, and we can both put our feet up.', 'One thing, and then nothing: {habit}.', 'It always comes down to one. Today it is {habit}.', '{habit}. Then I will leave you alone.'],
    done: ['A perfect day. Just another one for you now.', 'I have nothing to teach you today. Go live a little.', 'Sit down a minute. You did it.', 'If it feels normal, that is the whole point.', 'We used to only talk about days like this.', 'Nothing to add. That does not happen often.', 'A quiet day for me. I like those.', 'You built this one yourself. Enjoy it.', 'Good day. Tell someone other than me.'],
  },
];

/** For the pictures that are worlds of their own (Dungeons), and only while you wear the one of your level. */
export const WORLD = [
  { bed: ['A thousand years I have slept. You can manage one night.', 'Put the light out. Some of us are buried here.'], todo: ['There is sand in my eyes. {habit} would help.'], done: ['I can see a bit of daylight from in here.'] },
  { bed: ['I am frozen. You are only awake. Go to bed.'], todo: ['The ice cracks a little each time. {habit}.', 'I am ice. I can wait. {habit} should not.'], done: ['The ice moved. Do not get excited.'] },
  { bed: ['I took an oath to guard your sleep. Help me out.'], todo: ['I gave my word to stand here until {habit} is done.'], done: ['The gate held today. Good.'] },
  { bed: ['Even a volcano goes quiet at night.'], todo: ['Something under the rock wants out. Give it {habit}.'], done: ['Feel that? The ground is warm.'] },
  { bed: ['A sharp blade goes back in its sheath at night.'], todo: ['One cut: {habit}.'], done: ['Back in the sheath. Nothing left to cut.'] },
  { bed: ['I will keep the lanterns. You go and rest.', 'The water is still. You should be too.'], todo: ['There is still a ripple out there: {habit}.'], done: ['Not a ripple left. Well done.'] },
  { bed: ['Clouds below, stars above. Close your eyes.'], todo: ['The wind is good. {habit}, and up.'], done: ['We are above the clouds now.'] },
  { bed: ['Even beasts curl up at night.'], todo: ['The chains are off. Use that on {habit}.'], done: ['No chain would have held today.'] },
  { bed: ['Kings rest too. Good night.', 'It is {time}. Time for a long, golden sleep.'], todo: ['Gold is made one piece at a time. {habit}.'], done: ['Today goes on the wall, in gold.'] },
  { bed: ['The stars can take it from here. Rest.'], todo: ['One more star for tonight: {habit}.'], done: ['Another one lit. Look up later.'] },
];

/** Lines any of them could say. By the hour, so none of them is said at the wrong time. */
export const PLAIN = {
  any: ['Still open: {habit}.', '{habit} first, phone after.', 'You do not need a good mood for {habit}.', '{habit}. Start badly. It still counts.', '{habit}. The boring part is the part that works.', 'Now close me. {habit}.', '{habit}. Nobody is watching. Well, me.', 'Between you and me: {habit}.', 'Here is a thought: {habit}.', '{habit} does not care how the day is going.', 'No speech today. {habit}.', 'Of everything on the list, this one: {habit}.'],
  early: ['Morning. {habit} is on the table.', 'Get {habit} out of the way early.', 'The morning is still on your side. {habit}.', 'It is still early. {habit} fits.'],
  day: ['There is a lot of day left. {habit} fits in it.', 'The afternoon goes fast. {habit}.', 'Good moment for {habit}. A better one is not coming.', 'Between two things today there is room for {habit}.'],
  late: ['There is still time for {habit}.', 'Before the sofa wins: {habit}.', 'The day is closing. {habit} still gets in.', 'It is not too late for {habit}.'],
  // Only what belongs to the evening is left, and it is not evening yet.
  tonight: ['{habit} tonight. Nothing before that.', 'You are ahead. Only {habit}, later.', 'The rest of the day belongs to you. {habit} tonight.', 'Nothing to do right now. {habit}, this evening.'],
  // The day is perfect: whatever is left is a gift.
  extra: ['Today is perfect already. {habit} is extra.', '{habit}, if you feel like it. The day is won.', 'You owe today nothing. {habit} would be a bonus.', 'Only if there is energy left: {habit}.', '{habit} is still there. It can also stay there.', 'Going for more? {habit}.', 'The day is safe. {habit} is just for you.', '{habit} now would only be showing off. I like showing off.', 'You can stop here. Or {habit}, your call.', 'Dessert: {habit}.', 'No reason to do {habit} today. Except that you like it.'],
  // Something is missing and can't be done any more: last night's sleep.
  over: ['That is all you can still do today. It is enough.', 'What is left can only be fixed tonight, by sleeping.', 'Nothing more to do today. The next chance is bedtime.'],
  // Everything is done, and no core habits to call the day perfect.
  all: ['Everything on the list is done.', 'All ticked. Go do something else.', 'Nothing left. I checked under the sofa.'],
  bed: ['It is {time}. Put it down.', 'Tomorrow asks for one thing tonight: sleep.', 'The phone will survive the night without you.', 'My eyes are closing. Copy me.', 'One more video is never one.', 'Good night. I mean it.'],
  bedLeft: ['Sleep now and you get {left}.', '{left} until {wake}. Take them.', 'Up at {wake}. That leaves {left}.'],
};

/** The morning after a missed day, and the way back after a relapse (progression.js). */
const AGAIN = ['Yesterday is over. {habit}.', 'New day, clean page. {habit}.', 'One missed day is only a day. {habit}.', 'We do not carry yesterday. {habit}.', 'Good, you are here. {habit}.'];
const BACK = {
  1: ['One is enough today. Any one. {habit}?', 'We start small. {habit}, and today is safe.', 'I am still here. One thing: {habit}.', 'No lecture. {habit}, and we are moving again.', 'The list is long, today is not. Only {habit}.', 'Forget the numbers for now. {habit}.', 'All I ask today is one tick. {habit}?', 'Slow is fine. {habit}, and that is today done.', 'One tick turns it around. It can be {habit}.', 'You are not starting from zero. Start with {habit}.'],
  2: ['Two are enough today. {habit} is one of them.', 'Two small things today. {habit} first?', 'Two today, and the way back is done. {habit}.', 'Still small, still safe: two today. {habit}?', 'Two ticks today, no more. {habit}?', 'One and then one more. {habit} first.', 'You are nearly back. Two today: {habit} and one more.'],
};

/** On a day you called rough, or after days of low mood, it is on your side whatever the level. */
export const SOFT = {
  bed: ['Nothing to prove tonight. Just sleep.', 'Tomorrow can be small. Good night.', 'Hard days end too. This one is over. Rest.', 'You do not have to solve anything tonight.', 'Phone away, blanket up. That is all there is to do.', 'If your head is loud, lie down anyway. Resting counts.', 'At night everything looks bigger. Look again in the morning.', 'I will stay up. You do not have to.', 'You got to the end of today. That was the job.'],
  day: ['I am not going anywhere. Take it slowly.', 'You opened the app. On a day like this, that counts.', 'Hard days pass. Is there someone you could talk to today?', 'You do not have to feel better right now.', 'Eat something good today. That counts as help.', 'Open a window. Then decide about the rest.', 'It has been heavy lately. I noticed. I am still here.', 'Send one message to someone you like. Any message.', 'Nothing about today decides who you are.', 'One small thing today. Or none, and a glass of water.', 'Go outside for five minutes. The list will wait.', 'No jokes today. I am just here.', 'Lower the bar until you can step over it.', 'You can be tired. You do not have to explain it to me.', 'Bad weeks end without asking permission. This one will too.'],
  // You said so yourself: nothing can be lost today.
  rough: ['Only the minimum counts today. That is enough.', 'Nothing can be lost today. I checked.', 'You called it a rough day. That was a good call.', 'Rest, eat, sleep early. That is the whole plan.', 'I am not going anywhere. Take it slowly.', 'Today is allowed to be small.', 'Is there someone you could talk to today?'],
  // How your coach asks for {habit} then: every one of them can be answered with no.
  ask: ['If you have it in you: {habit}. If not, tell me.', 'Only if today lets you: {habit}.', '{habit}, slowly. Or not today, and that is fine.', 'Small version of {habit}? Any version.', 'No pressure. {habit} is here when you are.', 'Would {habit} help a little today?', '{habit}, or a glass of water and some air. You pick.', 'I am asking softly: {habit}?', '{habit} can wait for a better day. Unless you want it.', 'If one thing gets done today, it could be {habit}. It could also be rest.'],
  // A week of it or more.
  long: ['It has been heavy for a while. You do not have to carry it alone. Tell someone.', 'When it stays heavy for weeks, a doctor is a good person to tell.'],
  // Not said yet, and it can still be.
  offer: ['If today is too much, call it a rough day on Today. Nothing is lost then.', 'There is a Rough day button on Today. This is what it is for.'],
};
const AWAY = ['You are on vacation. So am I.', 'Nothing is counted today. Enjoy it.', 'Rest is part of the plan. Have fun.', 'Leave me in your pocket. Look at where you are.', 'I brought sunglasses.', 'Send me a postcard.'];
const ILL = ['Rest. Getting well is the only job today.', 'Water, sleep, repeat. I will be here.', 'Nothing can be lost. Get well first.', 'Soup. Blanket. That is the whole list.', 'Your body is already working on it. Let it.', 'No training. I will say it again if I have to.'];
const EMPTY = ['Nothing to do yet. Pick a few habits on Today.', 'Give me one habit. We start there.', 'You choose the habits. I grow with them.'];

const LOW_DAYS = 2; // days in a row of low mood before it softens
const LONG_LOW = 7; // and before it says that somebody should know
const EVENING = '17:00';
/** Morning, afternoon or evening: 0, 1 or 2. */
const partOf = (now) => (now.getHours() < 12 ? 0 : now.getHours() < 18 ? 1 : 2);

/** Can't be done any more today: a night that was too short is over. */
export const isOver = (state, habit, day) => kindOf(habit) === 'sleep' && !!state.sleep?.[day];

/** The habits still to do today, core ones first. The evening ones wait for the evening, and one counted by the week comes up
 * only when its week needs today, or when you picked it last night for today. */
export function missingHabits(state, now) {
  const day = dayKey(now);
  const done = state.completions?.[day] || [];
  const core = coreHabitIds(state);
  const early = nowHHMM(now) < EVENING;
  const focus = state.journal?.[shiftDay(day, -1)]?.focusHabit;
  const left = habitsOn(state, day).filter((h) => !done.includes(h.id) && !isOver(state, h, day) && (!isWeekly(h) || h.id === focus || weekOf(state, h, day).due) && !(early && whenOf(h) === 'evening'));
  return [...left.filter((h) => core.includes(h.id)), ...left.filter((h) => !core.includes(h.id))];
}

const KIND = 7;
/** With "Support" on it is never hard on you: it speaks like it does near the top (see guide.js). */
const voiceAt = (state, level) => Math.max(0, Math.min(state.prefs?.guide === 'support' ? Math.max(level, KIND) : level, VOICES.length) - 1);

/** The lines of the world you see, while the alter you wear is the one that speaks. */
function worldOf(state, level) {
  const at = voiceAt(state, level);
  const shown = state.prefs?.alterStyle === 'themed' && wornStage(state, stageIndexFor(level)) === at;
  return shown ? WORLD[at] : null;
}

/** The one thing missing for a perfect day. */
export function isLast(state, day, habit) {
  const left = coreFor(state, day).filter((id) => !(state.completions?.[day] || []).includes(id));
  return left.length === 1 && left[0] === habit.id;
}

/** Days of low mood in a row, or a day you called rough: nothing it says may be hard then. */
export const isHeavy = (state, day) => !!state.badDays?.[day] || lowMoodDays(state, day) >= LOW_DAYS;

const byHour = (now) => [PLAIN.early, PLAIN.day, PLAIN.late][partOf(now)];

/** What can be said about a habit that is still open: { lines (of its level), world, own (of that habit), tips (how to do it, see habitTips.js), plain, hour }. */
function about(state, now, level, habit) {
  const day = dayKey(now);
  const voice = VOICES[voiceAt(state, level)];
  const prog = progression(state, day);
  const fresh = !(state.completions?.[day] || []).length;
  // It ticks itself, so all there is to do is to say how the night was.
  if (kindOf(habit) === 'sleep') return { lines: habitLines(state, habit, now) };
  if (prog.restart && !prog.todayNear && coreFor(state, day).includes(habit.id)) return { lines: BACK[prog.restart.need] ?? BACK[2], own: habitLines(state, habit, now) };
  const last = isLast(state, day, habit);
  return {
    lines: last ? voice.last : voice.todo,
    world: last ? [] : (worldOf(state, level)?.todo ?? []),
    own: habitLines(state, habit, now),
    tips: spokenTips(state, habit.name),
    plain: PLAIN.any,
    hour: prog.missedYesterday && fresh ? AGAIN : now.getHours() < 5 || isAllDay(habit, partOf(now) === 2) ? [] : byHour(now), // still up after midnight is not "morning"
  };
}

/**
 * Which lines fit this moment, and the habit they are about: { lines, world, own, plain, hour, habit }. `turn` counts the taps:
 * each one is about the next habit, starting with `first` (the one the row under the alter asks for).
 */
export function linesFor(state, now, level, turn = 0, first = null) {
  const day = dayKey(now);
  const voice = VOICES[voiceAt(state, level)];
  const asleep = isAsleep(state, nowHHMM(now));
  if (isHeavy(state, day)) {
    if (asleep) return { lines: SOFT.bed };
    if (state.badDays?.[day]) return { lines: SOFT.rough };
    const offer = coreFor(state, day).length && badDayAvailable(state, day).ok && !isPerfectDay(state, day);
    return { lines: SOFT.day, plain: [...(offer ? SOFT.offer : []), ...(lowMoodDays(state, day) >= LONG_LOW ? SOFT.long : [])] };
  }
  if (asleep) return { lines: voice.bed, world: worldOf(state, level)?.bed, plain: [...PLAIN.bed, ...(timeLeft(state, now) ? PLAIN.bedLeft : [])] };
  if (isVacation(state, day)) return { lines: timeOffNow(state, day)?.why === 'ill' ? ILL : AWAY };
  if (!state.habits.length) return { lines: EMPTY };
  const done = state.completions?.[day] || [];
  const core = coreFor(state, day).filter((id) => state.habits.some((h) => h.id === id));
  const missing = missingHabits(state, now);
  const won = { lines: voice.done, world: worldOf(state, level)?.done };
  if (core.length && isPerfectDay(state, day)) {
    // What counts is done. Only another tap talks about the extras.
    if (!turn || !missing.length) return won;
    return { lines: PLAIN.extra, plain: voice.done, habit: missing[(turn - 1) % missing.length].name };
  }
  // Nothing that counts can be done right now: it is for tonight, or it is over.
  if (!missing.some((h) => core.includes(h.id)) && (core.length ? !turn || !missing.length : !missing.length)) {
    const later = habitsOn(state, day).find((h) => (core.length ? core.includes(h.id) : !isWeekly(h)) && !done.includes(h.id) && !isOver(state, h, day));
    if (later) return { lines: PLAIN.tonight, habit: later.name };
    return { lines: core.length ? PLAIN.over : PLAIN.all };
  }
  const lead = missing.find((h) => h.id === first);
  const order = lead ? [lead, ...missing.filter((h) => h !== lead)] : missing;
  const habit = order[turn % order.length];
  return { ...about(state, now, level, habit), habit: habit.name };
}

/** How long you'd sleep going now, when you gave the time you get up and there is still a night left: "6h 40m". */
function timeLeft(state, now) {
  const wake = state.reminders?.schedule?.wake;
  const left = wake ? minutesBetween(nowHHMM(now), wake) : 0;
  return left >= 3 * 60 && left <= 10 * 60 ? { left: fmtDuration(left), wake } : null;
}

const FRESH = 14; // days before a line may come back while there are others
const KINDS = [['lines', 5], ['world', 1], ['own', 3], ['tips', 3], ['plain', 2], ['hour', 1]];

/**
 * One of those lines: { turn, line, text, key }. `last` is what this gave before and `random` goes from 0 to 1.
 * `first` is the habit the screen asks for. `heard` ({ line: day }, see heard.js) is what it said lately: a line comes back
 * only when the others are used up, and with it the alter may also say something it noticed (alterFacts.js), once.
 */
export function pickLine(state, now, level, last = null, random = Math.random(), { first = null, heard = null } = {}) {
  const day = dayKey(now);
  const turn = last && last.day === day ? last.turn + 1 : 0;
  const calm = !isHeavy(state, day) && !isVacation(state, day);
  const noticed = heard && calm && turn < 2 ? moment(state, now, { turn, heard, asleep: isAsleep(state, nowHHMM(now)) }) : null;
  if (noticed) return { turn, day, line: noticed.key, text: noticed.text };
  const fits = linesFor(state, now, level, turn, first);
  // Not what the card on Today is asking right now.
  const about = fits.habit && state.habits.find((h) => h.name === fits.habit);
  const asked = about ? askLine(state, now, level, about) : null;
  const words = { habit: fits.habit, time: nowHHMM(now), ...timeLeft(state, now) };
  const age = (l) => (heard?.[l] ? Math.min(FRESH, daysBetween(heard[l], day)) : FRESH);
  const pool = KINDS.flatMap(([kind, weight]) => {
    const list = (fits[kind] || []).filter((l) => l !== last?.line && fill(l, words) !== asked);
    return list.map((line) => ({ line, kind, weight, age: age(line) }));
  });
  const oldest = Math.max(...pool.map((x) => x.age));
  const best = pool.filter((x) => x.age === oldest);
  const share = best.map((x) => x.weight / best.filter((y) => y.kind === x.kind).length);
  let at = random * share.reduce((a, b) => a + b, 0);
  const i = share.findIndex((s) => (at -= s) < 0);
  const { line } = best[i < 0 ? best.length - 1 : i];
  return { turn, day, line, text: fill(line, words) };
}

const fill = (line, words) => line.replace(/\{(\w+)\}/g, (all, k) => words[k] ?? all);

const weave = (lists) => {
  const out = [];
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i += 1) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
};
const spread = (text) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);
const dayNo = (day) => Math.round(parseDay(day).getTime() / 86400000);

const ORDER = ['lines', 'plain', 'own', 'hour'];

/** How your coach asks for a habit on Today: the same words for a whole part of the day, and others the next time. */
export function askLine(state, now, level, habit) {
  const day = dayKey(now);
  const says = isHeavy(state, day) ? { lines: SOFT.ask } : about(state, now, level, habit);
  // Another kind each part of the day, so nothing comes twice in one day and each kind lasts longer.
  const n = dayNo(day) * 3 + partOf(now);
  const kinds = ORDER.filter((k) => says[k]?.length);
  const kind = kinds[n % kinds.length];
  const all = kind === 'lines' ? [...says.lines, ...(says.world ?? [])] : says[kind];
  return fill(all[(Math.floor(n / kinds.length) + spread(habit.name)) % all.length], { habit: habit.name });
}

/** What it says about bedtime on a day, in a notification: never the line of the days before. */
export function bedLine(state, level, day, time) {
  if (isHeavy(state, day)) return SOFT.bed[dayNo(day) % SOFT.bed.length];
  const all = weave([VOICES[voiceAt(state, level)].bed, PLAIN.bed, worldOf(state, level)?.bed ?? []]);
  return fill(all[dayNo(day) % all.length], { time });
}
