/**
 * How to get the most out of each habit: short, concrete, and only what has something behind it. Anything can be added
 * piece by piece: a new line here shows up on that habit's page.
 *
 * Each page: { emoji, parts: [[title, [[name, text, KNOW?], …]], …], from } with `from` who it comes from.
 * What people find by themselves is kept apart, in state.tips (see tipsOf).
 *
 * House rules: nothing that needs a prescription is explained beyond "ask a doctor", no doses past the label, and what is
 * popular but harmful goes in "Leave out" with the reason.
 */
import { ALL_HABITS, HABIT_GROUPS, nameKey } from './habitPresets';
import { KNOW, LEAVE, LOOKS_TIPS, page } from './looksTips';

export { KNOW, LEAVE };

export const TIPS = {
  ...LOOKS_TIPS,

  // ---- Home and order
  'Make the bed': page('🛌', 'NHS', [
    ['Air it first', 'Pull the duvet back while you get ready, then make it. It dries what you sweated.'],
    ['Make it easy', 'One duvet and no cushions: 30 seconds.'],
  ], [
    ['Sheets', 'Every one or two weeks, hot. The pillowcase every week, for skin and hair.'],
  ]),
  'Tidy up': page('🧹', 'What works in practice', [
    ['Surfaces first', 'Table, counter, floor. The room looks done before it is.'],
    ['With a timer', 'Stop when it rings. Knowing it ends is what makes you start.'],
    ['Things have a home', 'What you put away every day is what never had a place.'],
  ], [
    ['One in, one out', 'Something new comes in, something goes to the donation box.'],
    ['Never empty-handed', 'Each time you change rooms, take one thing that belongs there.'],
  ]),
  'Plan tomorrow': page('📋', 'Baylor University sleep lab', [
    ['Three things', 'The three that would make it a good day. The rest is extra.'],
    ['Be specific', '"Write page one" and not "thesis". With a detailed list people fell asleep about nine minutes sooner.'],
    ['Give them an hour', 'On the calendar. What has no time gets pushed.'],
  ], [
    ['Leave it ready', 'Bag, clothes, bottle. Tomorrow starts on its own.'],
    ['Then close it', 'On paper and not in your head, or you will think it over in bed.'],
  ]),

  // ---- Body
  Gym: page('🏋️', 'Reviews of strength training, American College of Sports Medicine', [
    ['A little more each time', 'One more rep, or the next plate. The app shows what you did last time: beat it somewhere.'],
    ['Close to failure', 'Stop when you could do one to three more. Going all the way on every set isn’t needed to grow.'],
    ['Sets', '10 to 20 hard ones for each muscle in a week, over at least two days.'],
    ['Rest', 'Two to three minutes on the big lifts. Short rests make you tired, not bigger.'],
    ['All the way', 'The whole movement, slower on the way down.'],
  ], [
    ['What shows the most', 'Side and rear shoulders, upper back and upper chest. They make the waist look smaller too.'],
    ['An easy week', 'When everything feels heavier than it should: half the sets. Not by the calendar: in a trial, a planned week off gave no more muscle and a bit less strength.'],
    ['Outside of it', 'Sleep and protein. Without them you only train the tiredness.', KNOW],
  ], [
    ['A new plan every two weeks', 'You only see what works after eight to twelve.'],
    ['Steroids and SARMs', 'Heart, hormones and fertility, sometimes for good. SARMs aren’t approved for anyone.'],
  ]),
  Cardio: page('🏃', 'World Health Organization', [
    ['How much', '150 to 300 easy minutes a week, or half of that if it is hard.'],
    ['Mostly easy', 'You can still talk in full sentences. It feels too slow, and that is the point.'],
    ['One hard day', 'Four times four minutes fast, with three easy ones in between.'],
    ['Not before weights', 'After them, or on another day, so your legs are there for the lifts.'],
  ], [
    ['Build up slowly', 'No run more than a tenth longer than your longest of the last month. Among 5,200 runners, bigger jumps went with more injuries.'],
    ['Kind to the joints', 'Bike, rower, swimming or walking uphill count the same.', KNOW],
  ], [
    ['On an empty stomach', 'Over the weeks it doesn’t burn more fat. Do it when it suits you.'],
    ['Sweating more', 'That is water, and it comes back with the first glass.'],
  ]),
  Steps: page('🚶', 'The Lancet Public Health, 2025', [
    ['7,000 already counts', 'Most of the health benefit is there by then. Going on to 10,000 adds a little, mostly against low mood and dementia.'],
    ['After meals', 'Ten minutes after lunch and dinner are 2,000 steps, and your blood sugar rises less.'],
    ['Calls', 'Stand up when the phone rings and don’t sit until it ends.'],
  ], [
    ['Faster', 'A pace where talking is a bit harder is worth more than a stroll.'],
    ['Before you sit', 'One stop earlier, the far end of the car park, the stairs. Done before you get home.'],
  ], [
    ['All or nothing', '4,000 is much better than 2,000. A short walk at night is never wasted.'],
  ]),
  Stretch: page('🤸', 'Sports Medicine, 2025', [
    ['How long', '30 to 60 seconds each, up to about ten minutes a week for a muscle. Past that you gain nothing.'],
    ['How far', 'A mild pull you could breathe through. Pain makes the muscle hold back.'],
    ['When', 'After training or at night. Before weights, only short ones, and warm up by moving.'],
  ], [
    ['Where first', 'Hip flexors, chest, hamstrings and ankles: what sitting shortens.'],
    ['Lift through it too', 'Full-range weights make you more flexible about as well as stretching does.'],
  ], [
    ['Against soreness', 'It hardly changes it. Sleep and moving a little do more.'],
  ]),
  Sport: page('⚽', 'World Health Organization', [
    ['With people', 'A fixed day with others is the one you don’t skip.'],
    ['Warm up', 'Ten minutes with changes of direction. It takes a big share of knee and ankle injuries away.'],
    ['It counts as cardio', 'Take a hard session off that week if you played hard.', KNOW],
  ], [
    ['The day after', 'Leave leg day a day apart.'],
  ]),
  Creatine: page('🥤', 'International Society of Sports Nutrition', [
    ['3 to 5 g, every day', 'Rest days too. It works by filling the muscle up, not by the hour.'],
    ['With something you always do', 'Breakfast, or brushing your teeth. The time makes no difference.'],
    ['Plain monohydrate', 'The cheapest is also the one with the studies.'],
    ['The scale goes up', 'A kilo or two in the first weeks, of water inside the muscle. It isn’t fat.', KNOW],
  ], [
    ['Loading', 'You can skip it. Without it, the muscle is full in three to four weeks.', KNOW],
    ['Kidneys', 'With a kidney problem, ask your doctor first. It also raises creatinine in blood tests: say you take it.', KNOW],
  ], [
    ['Weeks on and off', 'There is nothing to rest from.'],
    ['Fear for your hair', 'It came from one small study in 2009. A 2025 trial that looked at the hair itself found no difference.'],
  ]),
  Vitamins: page('💊', 'NHS', [
    ['Vitamin D', '10 micrograms a day in autumn and winter, when the sun isn’t enough.'],
    ['With a meal', 'One with some fat: A, D, E and K get in better that way.'],
    ['Food first', 'A multivitamin doesn’t replace fruit and vegetables. It covers small gaps.'],
  ], [
    ['Test, then take', 'Iron, zinc and high doses only after a blood test says you need them.'],
    ['No animal food', 'Then B12 isn’t optional.', KNOW],
  ], [
    ['Huge doses', 'Over 100 micrograms of vitamin D a day can hurt you. What you don’t need, at best, you flush.'],
    ['Hair, skin and nails', 'Mostly biotin, which few people lack. It also changes the results of blood tests.'],
  ]),
  'Omega-3': page('🐟', 'NHS, European Food Safety Authority', [
    ['Fish first', 'Twice a week, one of them oily. Tinned sardines and mackerel count, and are cheap.'],
    ['Read the back', 'What counts is EPA plus DHA, about 250 mg a day, and not the "1,000 mg of fish oil" on the front.'],
    ['With food', 'It gets in better and comes back up less.'],
  ], [
    ['No fish', 'Oil from algae has the same EPA and DHA.', KNOW],
    ['Smells rancid', 'Then it is. Throw it out, and keep the next one in the fridge.', KNOW],
  ], [
    ['Taking a lot', 'Over 1 g a day has been linked to an irregular heartbeat. Only if a doctor says so.'],
  ]),
  'Cold shower': page('🥶', 'Sports science reviews, a Dutch trial', [
    ['Start at the end', 'Your normal shower, then 30 seconds cold. A little longer each week, up to two minutes.'],
    ['Breathe out', 'Long and slow, legs and arms first. The gasping eases within a minute or two, sooner once you are used to it.'],
    ['Not right after weights', 'Cold baths just after lifting take a bit off muscle growth. Leave some hours, or do it in the morning.'],
  ], [
    ['What it does', 'It wakes you up. In a Dutch trial people missed 29% less work through illness, but weren’t ill on fewer days.', KNOW],
  ], [
    ['For fat or testosterone', 'It doesn’t do that.'],
    ['With a heart condition', 'Ask a doctor first. The shock raises heart rate and blood pressure.'],
  ]),
  'Progress photo': page('📸', 'What coaches do', [
    ['Always the same', 'Same place, light, distance and hour. Morning, before breakfast.'],
    ['Three', 'Front, side and back, relaxed. The phone at chest height, on a timer.'],
    ['Compare far apart', 'Today with eight weeks ago. Against last week you will only see the light.'],
  ], [
    ['Light from the side', 'A window to one side shows shape. A lamp above flatters, but never the same way twice.'],
  ], [
    ['Judging it the same day', 'Take it, put it away. It is for the you of two months from now.'],
  ]),

  // ---- Weight and food
  'Weigh in': page('⚖️', 'Reviews of self-weighing', [
    ['Same moment', 'After the bathroom, before eating or drinking.'],
    ['Look at the week', 'A day goes one or two kilos up or down with salt, carbs and a late dinner. The average doesn’t lie.'],
    ['A good pace', 'Losing: 0.5 to 0.75% of your weight a week. Gaining: about half of that.'],
  ], [
    ['Stuck for two weeks', 'With honest logging, take 150 to 200 kcal off, or walk 2,000 steps more. Not both.', KNOW],
    ['If it ruins your day', 'Once a week works just as well.', KNOW],
  ], [
    ['Drying out for a number', 'Sauna and no water change the scale, not you.'],
  ]),
  'Log food': page('📝', 'Obesity (journal), 2019', [
    ['Before you eat', 'Then it still can change what goes on the plate.'],
    ['What people forget', 'Oil, sauces, drinks, and what you taste while cooking. A spoon of oil is 120 kcal.'],
    ['Often beats exact', 'Those who lost the most wrote things down three times a day or more, in under 15 minutes in all.', KNOW],
  ], [
    ['Weigh what is dense', 'Rice, pasta, nuts, cheese, oil. Nobody misjudges lettuce.'],
    ['Eating out', 'Pick the closest thing, add a little for the oil, and move on.'],
    ['You missed one', 'Log the next. A day with a hole is better than no day.', KNOW],
  ], [
    ['When it stops being healthy', 'If counting makes you afraid of food, stop and talk to someone. That comes before any number.'],
  ]),
  Protein: page('🥩', 'British Journal of Sports Medicine', [
    ['How much', 'About 1.6 g for each kilo you weigh. Up to 2.2 while you are losing weight.'],
    ['Spread it', 'Three to five meals with 25 to 40 g.'],
    ['Begin with it', 'Choose the protein first and build the plate around it.'],
  ], [
    ['Cheap ones', 'Eggs, tinned tuna, chicken legs, skyr, cottage cheese, lentils, tofu.'],
    ['Behind at dinner', 'Skyr or casein before bed closes the gap, and the muscle uses it overnight.'],
    ['It fills you up', 'It is what helps the most with hunger on fewer calories.', KNOW],
    ['Kidney disease', 'Ask your doctor before you eat this much: many people with it need less.', KNOW],
  ], [
    ['The half hour after training', 'What counts is the day’s total. Eat when it suits you.'],
    ['Shakes as magic', 'They are just food that is easy to carry.'],
  ]),
  Macros: page('🍎', 'Sports nutrition reviews', [
    ['In this order', 'Calories, then protein. Fat and carbs can move around.'],
    ['A floor for fat', 'At least 0.6 g for each kilo, for your hormones.'],
    ['Fibre', '25 to 30 g a day. It is what keeps you full.'],
  ], [
    ['Carbs around training', 'Some before and after. It is where you feel them.'],
    ['Same breakfast and lunch', 'Decide once, and only dinner is left to work out.'],
  ], [
    ['To the gram', 'Within 5% is on target. Chasing zero is how people give up.'],
  ]),
  Breakfast: page('🍳', 'Trials on breakfast and weight', [
    ['Protein in it', '25 g or more: eggs, skyr, or a scoop in the oats. You get to lunch less hungry.'],
    ['Something with fibre', 'Oats, fruit, wholegrain bread.'],
    ['Two you repeat', 'One for days with time, one for days without.'],
  ], [
    ['Ready the night before', 'Oats in the fridge take three minutes.'],
  ], [
    ['Forcing it', 'Skipping it doesn’t slow your metabolism. If you aren’t hungry, eat later.'],
  ]),
  Water: page('💧', 'European Food Safety Authority', [
    ['How much', 'About 2.5 litres a day for men and 2 for women, and a fifth of it comes in food.'],
    ['Check the colour', 'Pale yellow is fine. Dark means drink, clear all day means you can ease off.'],
    ['Tied to things', 'One when you wake up, one with each meal. A bottle in sight does the rest.'],
  ], [
    ['Training and heat', 'Around half a litre more for each hour. Past an hour of sweating, some salt too.'],
    ['Less at night', 'Drink most of it before dinner and sleep through.'],
  ], [
    ['Litres in one go', 'It can be dangerous, and you don’t keep it anyway.'],
    ['Alkaline and detox', 'Your body sets its own pH. The tap is fine.'],
  ]),
  'Fruit & veg': page('🥦', 'World Health Organization, University of St Andrews', [
    ['400 g', 'Five handfuls. Two of fruit and three of vegetables.'],
    ['Half the plate', 'Serve them first, before the rest takes the room.'],
    ['Frozen counts', 'Same vitamins, no rush to use it.'],
  ], [
    ['It shows on your face', 'Carrots, peppers and dark greens give the skin a warmer tone. In a study, people noticed after six weeks.', KNOW],
    ['Change colours', 'Each colour brings something different.'],
  ], [
    ['Juice', 'It counts once a day at most: the sugar stays and the fibre goes.'],
  ]),
  'No fast food': page('🍟', 'What works in practice', [
    ['A ten-minute dinner', 'Always have one at home: eggs, tinned tuna, rice in a pouch, frozen vegetables.'],
    ['Decide before you are hungry', 'On the way home it is already too late.'],
    ['Delete the apps', 'Having to install it again is enough to think twice.'],
  ], [
    ['If you do go', 'Grilled, water, no large size. Log it and move on.'],
    ['Make your own', 'With lean mince, a burger at home has far fewer calories.'],
  ]),
  'No sugary drinks': page('🧃', 'World Health Organization, dentists', [
    ['Why it is worth it', 'They don’t fill you up, so those calories come on top of everything else.', KNOW],
    ['Zero versions', 'A step away from sugar, not a way to lose weight: the WHO advises against them for that. Water is where you want to end up.'],
    ['Something cold with bubbles', 'Sparkling water with lemon or mint is often what you wanted.'],
  ], [
    ['Teeth', 'Sour drinks soften the enamel. With a meal and not in sips all day, and wait to brush.', KNOW],
    ['Energy drinks', 'Count the caffeine too: a large can has as much as two coffees.'],
  ]),
  'Meal prep': page('🥡', 'Food safety agencies', [
    ['Keep it simple', 'One protein, one carb, two vegetables. Sauces make it feel different.'],
    ['Cook while it cooks', 'Oven, pot and pan at once: about an hour for three days.'],
    ['Cool it fast', 'In the fridge within two hours, rice within one. Rice keeps a day there, the rest two or three. Freeze what is left, and reheat until it steams.'],
  ], [
    ['Shop the same day', 'With a list, after eating.'],
    ['Portions with a number', 'Weigh the pot once and split it. Logging takes a second all week.'],
  ]),
  'New recipe': page('🍲', 'What works in practice', [
    ['Close to what you like', 'Change one thing in a dish you already make.'],
    ['Pick it before you shop', 'And read it to the end first.'],
    ['Keep the good ones', 'Save them in your meals here, and they log in one tap.'],
  ]),

  // ---- Mind
  Read: page('📖', 'What readers do', [
    ['Same place, same time', 'In bed or on the sofa, with the book already there.'],
    ['Phone in another room', 'If you have to get up for it, you read one more page instead.'],
    ['Ten pages', 'That is around 15 books a year.'],
  ], [
    ['Drop the bad ones', 'You are allowed to stop at page 50. It is how people stop reading.'],
    ['One line', 'When you close it, say in one sentence what it said. You will remember far more.'],
    ['Two at a time', 'A light one for tired nights.'],
  ]),
  Language: page('🗣️', 'Research on memory and learning', [
    ['Every day, short', 'Fifteen minutes daily beat two hours on Sunday.'],
    ['Cards that come back', 'Spaced repetition, like Anki. Ten new words a day are plenty.'],
    ['Listen to what you nearly get', 'Series and podcasts where you catch most of it.'],
    ['Speak early', 'Badly, from the first weeks. It is the part no app does for you.'],
  ], [
    ['Whole sentences', 'Learn words inside one. The grammar comes with them.'],
    ['Talk to yourself', 'Say what you are doing. You find out which words you miss.'],
  ], [
    ['Only keeping the streak', 'If it got easy, it stopped teaching you.'],
  ]),
  Meditate: page('🧘', 'NHS, reviews of mindfulness', [
    ['Sit and count', 'Breaths, from one to ten, then again.'],
    ['Your mind will wander', 'Noticing and coming back is the exercise, not the failure.', KNOW],
    ['After something fixed', 'Coffee, a shower. Ten minutes is enough, and two are better than none.'],
  ], [
    ['Guided at first', 'A voice helps in the first weeks.'],
    ['Eyes open', 'Or walking slowly, if sitting still makes you anxious.'],
  ], [
    ['Emptying your mind', 'Nobody does that. It isn’t what it is for.'],
  ]),
  Journal: page('📓', 'Research on expressive writing', [
    ['What weighs on you', 'And how it feels, without fixing the spelling. Nobody will read it.'],
    ['Stuck?', 'Start with "Today I noticed…" and don’t lift the pen for five minutes.', KNOW],
    ['In bed soon', 'End with tomorrow’s list, so it stays on paper.'],
  ], [
    ['Read it back', 'Once a month. You see what keeps coming back.'],
  ]),
  '3 good things': page('🙏', 'Seligman and others, 2005', [
    ['Small counts', 'The coffee, a message, no traffic.'],
    ['And why', 'One reason for each. It is the part that makes it work.'],
    ['Not the same ones', 'Looking for new ones is what changes what you notice.'],
  ], [
    ['Tell someone', 'If one of them is a person, send it to them.'],
  ]),
  'Hobby time': page('🎨', 'What works in practice', [
    ['Leave it out', 'The guitar on a stand, the paper on the table. Two minutes of setting up is what stops you.'],
    ['Be bad at it', 'It is yours. Nobody is grading it.', KNOW],
  ], [
    ['With others', 'A class or a group gives it a day of its own.'],
  ], [
    ['Making money from it', 'It is a good way to end up with a second job and no hobby.'],
  ]),
  Instrument: page('🎸', 'Research on practice', [
    ['Slower', 'At the speed where you make no mistakes. Your hands learn what they repeat, errors too.'],
    ['Four bars', 'Take the hard bit out, get it right, then put it back in.'],
    ['Short and daily', 'Fifteen minutes a day beat two hours at the weekend.'],
  ], [
    ['Record yourself', 'Once a week. You hear what you can’t while playing.'],
    ['End with a song', 'Something you play well, for fun.'],
  ]),
  'Get outside': page('🌳', 'Scientific Reports, 2019', [
    ['Two hours a week', 'It is from there that people report feeling better. It can be in pieces.'],
    ['Something green', 'A park or the sea does more than a street.'],
    ['Look far', 'A few minutes at things in the distance rest your eyes after a screen.'],
  ], [
    ['Before noon', 'You get your morning light in the same walk.'],
    ['No headphones', 'Once in a while. It is when ideas turn up.'],
  ]),

  Write: page('✏️', 'What writers do', [
    ['Small and every day', '300 words is one page. A year of them is a book.'],
    ['Write first, fix later', 'Two different jobs. Correcting each sentence is how you stay on the first.'],
    ['Stop in the middle', 'When you know what comes next. Tomorrow you start by finishing it.'],
  ], [
    ['Nothing to say', 'Five minutes without lifting the pen, whatever comes. The first good line is often in there.'],
    ['Read it out loud', 'Where you stumble is what to rewrite.'],
    ['Let it rest', 'A day between writing and correcting. You see it like someone else’s.'],
  ], [
    ['Waiting to feel like it', 'It mostly comes after you begin.'],
  ]),

  // ---- Focus
  '#1 priority': page('⭐', 'What works in practice', [
    ['Pick it the night before', 'In the morning everything seems urgent.'],
    ['Before messages', 'The first hour, while nobody has asked you for anything.'],
    ['A first step you can’t refuse', '"Open the file and write one line." Starting is the hard part.'],
  ], [
    ['The one you avoid', 'That is usually it.', KNOW],
    ['Say what done looks like', 'Or it will never be.'],
  ]),
  'Quick tasks': page('⏱️', 'What works in practice', [
    ['All in one go', 'Ten minutes with a timer, once a day. One at a time, all day long, they eat the day.'],
    ['Two minutes or less', 'Do it then and there. Writing it down takes as long.'],
    ['Bigger than it looked', 'Out of this list, and onto the calendar with an hour.'],
  ], [
    ['After the real work', 'They feel productive, so they are what you hide in. Late in the day is a good place for them.'],
    ['One list', 'Wherever they turn up, they go to the same place.'],
  ]),
  'Deep work': page('🎧', 'Research on attention', [
    ['One task, written down', 'Before the timer starts.'],
    ['Phone in another room', 'Then checking it costs a walk. It is the checking that breaks your focus, more than having it in sight.'],
    ['60 to 90 minutes', 'Then a real break, away from a screen.'],
  ], [
    ['Something pops up?', 'Write it on paper and go back. It will wait.'],
    ['Leave a trail', 'End with one line saying where to start next time.'],
    ['Same place and hour', 'After two weeks it gets easier to get into it.'],
  ]),
  Study: page('📚', 'Dunlosky and others, 2013', [
    ['Test yourself', 'Close the book and write what you remember. It feels worse than rereading, and works far better.'],
    ['Spread it out', 'Four days of one hour beat one day of four.'],
    ['Old exams', 'Against the clock, long before the real one.'],
  ], [
    ['Explain it', 'Out loud, to someone who knows nothing about it. Where you stop is what to study.'],
    ['Mix subjects', 'Two or three problems of each kind, shuffled. You learn to tell them apart.'],
  ], [
    ['Rereading and highlighting', 'It feels like learning because it looks familiar.'],
    ['All-nighters', 'Sleep is when it gets stored. You would be trading marks for pages.'],
  ]),
  'Side project': page('💻', 'What works in practice', [
    ['The smallest version', 'Something that works this month, not everything next year.'],
    ['Leave the next step', 'Written down before you stop. Tomorrow you start in one minute.'],
    ['Show someone', 'Early and ugly. What they don’t understand is your list.'],
  ], [
    ['Only one', 'The new idea always looks better in the middle of the old one. Write it down and carry on.'],
  ]),
  Course: page('💡', 'Research on learning', [
    ['Do it along', 'Pause and do the exercise before they show it.'],
    ['Notes from memory', 'At the end, with the video closed.'],
    ['Finish before you buy', 'One at a time.'],
  ], [
    ['Use it this week', 'On something of yours, however small. What you don’t use is gone in a month.'],
  ]),
  'Weekly review': page('🗂️', 'What works in practice', [
    ['Same hour', 'Sunday afternoon, for example. Twenty minutes.'],
    ['Three questions', 'What went well, what didn’t, and what one thing changes next week.'],
    ['Only one change', 'Five new rules last until Tuesday.'],
  ], [
    ['Look ahead', 'Go through next week’s calendar and book the workouts first.'],
    ['Clear one thing', 'The email or the bill that has been following you.'],
  ]),

  // ---- Sleep and phone
  Sleep: page('😴', 'Sleep (journal), NHS', [
    ['Same hours', 'Going to bed and getting up at about the same time counts at least as much as how long you sleep.'],
    ['7 to 9 hours', 'In bed a little longer than that: nobody sleeps all of it.'],
    ['Cold, dark, quiet', '16 to 19 °C. If you can see your hand, it could be darker.'],
    ['Slow down', 'The last half hour with low lights and nothing new to think about.'],
  ], [
    ['Awake for 20 minutes', 'Get up, read something dull, and go back when you are sleepy.', KNOW],
    ['Alcohol', 'It knocks you out and then breaks up the second half of the night.', KNOW],
    ['Puffy eyes', 'Before any cream: a longer night, less salt at dinner, less alcohol.', KNOW],
    ['Bad nights for three months', 'Ask a doctor about CBT-I, a short course that retrains your sleep, also online. Guidelines put it before any pill.', KNOW],
    ['Tired after eight hours', 'And you snore, or have done for weeks? See a doctor. It could be apnoea.', KNOW],
  ], [
    ['Pills every night', 'Melatonin is for jet lag and shifted hours. It isn’t a sleeping pill.'],
    ['Mouth tape', 'Little shows it helps, and with a blocked nose it is a risk.'],
  ]),
  'Sleep schedule': page('🛏️', 'Sleep (journal), NHS', [
    ['Fix the morning first', 'Get up at the same time and the night follows.'],
    ['Weekends', 'An hour of difference at most. More is jet lag every Monday.'],
    ['An alarm to go to bed', 'Forty minutes before the time you want to be asleep.'],
  ], [
    ['Moving it', 'Fifteen minutes earlier every two or three days.', KNOW],
    ['Naps', 'Under half an hour, and before three.'],
  ]),
  'No phone in bed': page('📵', 'Research on screens and sleep', [
    ['Charge it elsewhere', 'In the kitchen or the hall. It is the one change that works on its own.'],
    ['A real alarm clock', 'So there is no excuse.'],
    ['Something on the pillow', 'A book. You need something to do instead.'],
  ], [
    ['It isn’t only the light', 'It is that it never ends. A calm series on a TV hurts less than a feed.', KNOW],
    ['For emergencies', 'Let calls from family through, and silence the rest.'],
  ]),
  'Phone-free morning': page('🌅', 'What works in practice', [
    ['It sleeps outside', 'If it isn’t in the room, the first hour is already won.'],
    ['Put something there', 'Water, light, shower, breakfast. An empty hour goes back to the phone.'],
    ['Silent until ten', 'Let a Focus mode of the phone do it on its own.'],
  ]),
  'Low screen time': page('📊', 'Research on phone use', [
    ['Only people', 'Turn off every notification that doesn’t come from a person.'],
    ['Off the first page', 'Or delete the app and use the website. Friction is what works.'],
    ['Black and white', 'In Accessibility, colour filters. Feeds get boring.'],
  ], [
    ['Not in these places', 'Table, bed and bathroom. Rules about places are easier than about minutes.'],
    ['Someone else’s code', 'Ask a friend to set the Screen Time password.'],
  ]),
  'Morning sunlight': page('☀️', 'Research on light and the body clock', [
    ['Within the first hour', 'It sets your clock, and that night sleep comes easier.'],
    ['How long', 'Ten minutes is a start, half an hour is better. In a study, each half hour of sun before ten went with sleeping about 20 minutes earlier.'],
    ['Outside', 'A window takes away most of it.'],
  ], [
    ['Join it to something', 'Coffee outside, or walking to work.'],
    ['Dark winters', 'A 10,000 lux lamp at breakfast, for 20 to 30 minutes. With bipolar disorder or an eye problem, ask a doctor first.'],
  ], [
    ['Looking at the sun', 'Never. Being outside is enough.'],
  ]),
  'No late caffeine': page('☕', 'Sleep (journal), 2024; European Food Safety Authority', [
    ['It depends how much', 'One coffee is fine up to four hours before bed. The strong ones still cut deep sleep twelve hours later.', KNOW],
    ['You don’t notice', 'You fall asleep the same and sleep worse. That is why it is hard to believe.', KNOW],
    ['What hides it', 'Energy drinks, cola, black tea and pre-workout, often with 200 to 300 mg.', KNOW],
  ], [
    ['In a day', 'Up to 400 mg, around four coffees, and no more than 200 at once. While pregnant, 200 in the whole day.'],
    ['Cutting down', 'One less every few days. All at once gives you a headache.', KNOW],
    ['Slump at three', 'Water and ten minutes outside first.'],
  ]),
  Breathe: page('🌬️', 'Research on slow breathing', [
    ['Out for longer', 'In for four, out for six. It is the breathing out that calms you.'],
    ['Five minutes', 'Around six breaths a minute, through the nose.'],
    ['Before, not after', 'An exam, a call, a hard set.'],
  ], [
    ['The quick one', 'Two breaths in through the nose, a long one out. Three times.'],
  ], [
    ['In water', 'Never do breathing exercises or hold your breath alone in a pool.'],
  ]),

  // ---- People
  'Call family': page('☎️', 'What works in practice', [
    ['A fixed day', 'Then nobody has to remember.'],
    ['While walking', 'You get the steps, and it stops being one more thing to do.'],
    ['One real question', '"What was the best part of your week?" and then listen.'],
  ], [
    ['Five minutes count', 'It is hearing you that matters.', KNOW],
    ['Ask for the stories', 'How they met, what they did at your age. One day you will want to know.'],
  ]),
  'See friends': page('🍻', 'Reviews on social ties and health', [
    ['Something that repeats', 'The same dinner every other Thursday beats "we have to meet up".'],
    ['Be the one who asks', 'Most people wait to be invited too.'],
    ['Do something', 'A game, a walk, cooking. Talking comes easier side by side.'],
  ], [
    ['Phones away', 'On the table they already make the conversation shallower.'],
    ['When you think of someone', 'Tell them right then. It takes ten seconds.'],
  ]),
  'Kind gesture': page('🤝', 'Psychological Science, 2018', [
    ['Small and today', 'Hold the door, carry the bag, bring the coffee you know they like.'],
    ['Say thank you properly', 'What they did, and what it changed for you. Two sentences are enough.'],
    ['Say the good thing', 'You thought it anyway. Out loud it takes five seconds.'],
  ], [
    ['It lands better than you think', 'In a study, people who wrote a thank-you letter expected it to feel awkward. Those who got it were happier than the writers guessed.', KNOW],
    ['Someone who won’t expect it', 'An old teacher, a colleague, who cleans the office.'],
  ], [
    ['Keeping score', 'If you wait for it to come back, it was a trade.'],
  ]),
  'Family time': page('👨‍👩‍👦', 'What works in practice', [
    ['One meal', 'Everyone at the table, no screens.'],
    ['Ask to be taught', 'A recipe, a repair, a card game.'],
    ['On the calendar', 'Like any other plan.'],
  ]),
};

/** Ready-made habits without a page of their own, and the one that covers them. */
const SAME_AS = {
  'No late screens': 'No phone in bed',
  'Phone out of the room': 'No phone in bed',
  'No Insta or TikTok': 'Low screen time',
  'Dark, cool room': 'Sleep',
  'Brain dump': 'Plan tomorrow',
  'Protein every meal': 'Protein',
  'Bedtime protein': 'Protein',
  Groceries: 'Meal prep',
  'Neck & shoulders': 'Posture check',
  'Change the sheets': 'Make the bed',
  Laundry: 'Clothes',
  'Wash gym clothes': 'Clothes',
  'Lay out clothes': 'Clothes',
  'Clean sneakers': 'Clothes',
  'Plan the week': 'Weekly review',
  'Sunday reset': 'Weekly review',
  'Hardest task first': '#1 priority',
  '3 priorities': '#1 priority',
  'Free writing': 'Write',
  'Daily win': '3 good things',
  'Talk to someone': 'See friends',
  'Reply to friends': 'See friends',
  'Be present': 'See friends',
  'Thank someone': 'Kind gesture',
  'Call a friend': 'See friends',
  'Invite someone': 'See friends',
};

/** A habit you made yourself: a word in its name says which page it is about. The first that fits. */
const BY_WORD = [
  [/\b(spf|sunscreen|sun cream)\b/, 'Sunscreen'],
  [/\b(floss|interdental)/, 'Floss'],
  [/\b(teeth|tooth|brush my|tongue|mouthwash|whiten|retainer)/, 'Brush teeth'],
  [/\b(brows?|eyebrows?|eye (cream|drops)|dark circles|sunglasses)\b/, 'Eyes & brows'],
  [/\b(beard|shav|moustache|mustache)/, 'Shave / beard'],
  [/\b(haircut|barber)/, 'Haircut'],
  [/\b(hair|scalp|shampoo|minoxidil)/, 'Hair care'],
  [/\b(skin|face wash|wash (my )?face|moisturi[sz]|cleanse|retin|acne|serum|lotion)/, 'Skincare'],
  [/\b(jaw|jawline|mewing|debloat|face)\b/, 'Face'],
  [/\b(posture|neck|chin tuck|dead hang)/, 'Posture check'],
  [/\b(nails?|cuticle|hand cream)\b/, 'Nails & hands'],
  [/\b(cold (shower|plunge|bath)|ice bath)/, 'Cold shower'],
  [/\bshower/, 'Shower'],
  [/\b(perfume|cologne|fragrance|deodorant|antiperspirant|scent|breath mints?)\b/, 'Scent & breath'],
  [/\b(outfit|clothes|style)\b/, 'Clothes'],
  [/\b(eye contact|small talk|speak(ing)? (slowly|slower|up)|public speaking|charisma)\b/, 'Presence'],
  [/\bselfies?\b/, 'Photos'],
  [/\b(run|running|jog|cycling|bike|swim|rowing|cardio|zone 2|hiit)\b/, 'Cardio'],
  [/\b(walk|steps)\b/, 'Steps'],
  [/\b(gym|lift|weights|workout|work out|push[- ]?ups?|pull[- ]?ups?|abs|calisthenics)\b/, 'Gym'],
  [/\b(stretch|yoga|mobility|pilates)/, 'Stretch'],
  [/\b(football|futsal|padel|tennis|basket|volley|surf|climb|boxing|judo|bjj)/, 'Sport'],
  [/\bcreatine/, 'Creatine'],
  [/\b(omega|fish oil)/, 'Omega-3'],
  [/\b(vitamin|supplement|magnesium|zinc|iron)/, 'Vitamins'],
  [/\bprotein/, 'Protein'],
  [/\b(caffeine|coffee)/, 'No late caffeine'],
  [/\b(water|hydrat)/, 'Water'],
  [/\b(fruit|veg|vegetables|salad|greens)\b/, 'Fruit & veg'],
  [/\b(soda|soft drinks?|sugary|coke)\b/, 'No sugary drinks'],
  [/\b(fast food|junk|takeaway|sweets)\b/, 'No fast food'],
  [/\b(sunlight|sunshine)\b/, 'Morning sunlight'],
  [/\bwake up\b|\bget up\b(?! (from|and|every))|^(be )?up (early|by|at)\b/, 'Sleep schedule'],
  [/\b(sleep|in bed by|bedtime|nap)\b/, 'Sleep'],
  [/\b(phone|screens?|instagram|tiktok|social media|scroll)/, 'Low screen time'],
  [/\b(meditat|mindful|pray)/, 'Meditate'],
  [/\bbreath/, 'Breathe'],
  [/\b(journal|diary)/, 'Journal'],
  [/\b(gratitude|grateful)/, '3 good things'],
  [/\b(read|book)\b/, 'Read'],
  [/\b(english|spanish|french|german|japanese|italian|mandarin|korean|duolingo|anki)\b/, 'Language'],
  [/\b(write|writing)\b(?! (code|down|tomorrow))/, 'Write'],
  [/\b(call|visit) (my )?(mum|mom|mother|dad|father|parents|grand\w+|brother|sister)\b/, 'Call family'],
  [/\b(study|exam|revise|homework)/, 'Study'],
  [/\b(guitar|piano|drums|violin|singing)\b/, 'Instrument'],
];

const PAGE_OF = new Map(Object.keys(TIPS).map((name) => [name.toLowerCase(), name]));
for (const [name, other] of Object.entries(SAME_AS)) PAGE_OF.set(name.toLowerCase(), other);

/** The page a habit is about (a key of TIPS), or null for one only you know. */
export function tipsPage(name) {
  const key = nameKey(name || '');
  return PAGE_OF.get(key) || BY_WORD.find(([word]) => word.test(key))?.[1] || null;
}

/** Where what you add yourself is kept: with the page, so two habits about the same thing share it, or by the habit's name. */
export const tipsKey = (name) => tipsPage(name) || nameKey(name || '');

/** Your own for that page, oldest first: [{ id, name, text, part? }]; `part` is the title of the one it goes under. */
export const tipsOf = (state, key) => (Array.isArray(state.tips?.[key]) ? state.tips[key] : []);

/** Something you can do, so it can be ticked as done: not the part to leave out, and not what is only good to know. */
export const canDo = (part, info) => part !== LEAVE && info !== KNOW;
/** How one of the page's is kept in `state.tipsDone[page]`: the same name can be in the morning and at night. */
export const doneId = (part, name) => `${part}/${name}`;
export const isDone = (state, key, part, name) => !!state.tipsDone?.[key]?.includes(doneId(part, name));

/** How many of a page you already do, yours too. One that left the page since no longer counts. */
export function doneCount(state, key) {
  const given = (TIPS[key]?.parts ?? []).flatMap(([part, tips]) => tips.filter(([name, , info]) => canDo(part, info) && isDone(state, key, part, name)));
  return given.length + tipsOf(state, key).filter((t) => t.done).length;
}
/** The name of the first one on a page you don't do yet, once you started ticking there. Null when there is none. */
export function nextTip(state, key) {
  if (!doneCount(state, key)) return null;
  const given = (TIPS[key]?.parts ?? []).flatMap(([part, tips]) => tips.filter(([name, , info]) => canDo(part, info) && !isDone(state, key, part, name)));
  return given[0]?.[0] ?? tipsOf(state, key).find((t) => !t.done)?.name ?? null;
}
/** Nothing ticked anywhere yet. */
export const noneDone = (state) => !Object.keys(state.tipsDone ?? {}).length && !Object.values(state.tips ?? {}).some((list) => Array.isArray(list) && list.some((t) => t.done));

const SAID = 96; // letters your alter gets through in one breath

/** The tips about a habit that are short enough to be said out loud, yours first: ["Cleanser: Gentle, twice a day."]. Not what you already do. */
export function spokenTips(state, name) {
  const key = tipsKey(name);
  const given = (TIPS[key]?.parts ?? []).filter(([title]) => title !== LEAVE).flatMap(([title, tips]) => tips.filter(([what]) => !isDone(state, key, title, what)));
  return [...tipsOf(state, key).filter((t) => !t.done).map((t) => [t.name, t.text]), ...given].filter(([, text]) => text).map(([what, how]) => `${what}: ${how}`).filter((line) => line.length <= SAID && !/[{}\n]/.test(line));
}

/** All the pages, by area, to look through: how you look first, then in the order the habits are suggested. */
export function tipsIndex() {
  const looks = Object.keys(LOOKS_TIPS);
  const seen = new Set(looks);
  const areas = HABIT_GROUPS.map((g) => ({
    title: g.title,
    pages: g.habits.map(([name]) => tipsPage(name)).filter((p) => p && !seen.has(p) && seen.add(p)),
  }));
  const rest = Object.keys(TIPS).filter((p) => !seen.has(p));
  areas.find((a) => a.title === 'Mind')?.pages.push(...rest);
  return [{ title: 'Looks', pages: looks }, ...areas].filter((a) => a.pages.length);
}

/** Habits of your own with no page here, that you wrote something about: their names. */
export function ownPages(state) {
  const names = new Map([...(state.archivedHabits || []), ...state.habits].map((h) => [tipsKey(h.name), h.name]));
  return Object.keys(state.tips || {}).filter((key) => !TIPS[key] && tipsOf(state, key).length).map((key) => names.get(key) ?? key.charAt(0).toUpperCase() + key.slice(1));
}

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** What a search finds: [{ page, tip? }], the pages called that first and then the ones where a tip says it (`tip` is its name). */
export function findTips(state, asked) {
  const words = plain(asked).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const has = (...texts) => words.every((w) => plain(texts.join(' ')).includes(w));
  const pages = [...tipsIndex().flatMap((a) => a.pages), ...ownPages(state)];
  const called = pages.filter((p) => has(p));
  const said = pages.filter((p) => !called.includes(p)).flatMap((p) => {
    const given = (TIPS[p]?.parts ?? []).flatMap(([, tips]) => tips);
    const [tip] = [...tipsOf(state, tipsKey(p)).map((t) => [t.name, t.text]), ...given].find(([name, text]) => has(name, text)) ?? [];
    return tip ? [{ page: p, tip }] : [];
  });
  return [...called.map((page) => ({ page })), ...said];
}

/** For the test: ready-made habits with nowhere to go. */
export const withoutTips = () => ALL_HABITS.map(([name]) => name).filter((name) => !PAGE_OF.has(name.toLowerCase()));
