/**
 * The rest of life (pure logic): a weekly social challenge, the haircut rhythm, the focus timer and
 * what a workout costs.
 */
import { addDays, dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { weekStart } from './training';

/** Social challenges from easiest to hardest. One a week; trying counts as much as succeeding. `or`: as hard, for who swaps it. */
export const SOCIAL_LADDER = [
  {
    key: 'smile',
    text: 'Say good morning to someone you usually ignore (neighbour, doorman, barista).',
    or: [
      { key: 'smile-2', text: 'Hold a door for someone and say hello.' },
      { key: 'smile-3', text: 'Smile at three people you walk past.' },
    ],
  },
  {
    key: 'thanks',
    text: 'Thank a cashier or waiter by looking them in the eye and asking how their day is going.',
    or: [
      { key: 'thanks-2', text: 'Ask the person serving you what they would order.' },
      { key: 'thanks-3', text: 'Thank someone who helps you every week and never hears it.' },
    ],
  },
  {
    key: 'directions',
    text: 'Ask a stranger for directions or a recommendation, even if you know the answer.',
    or: [
      { key: 'directions-2', text: 'Ask someone in a shop to help you choose something.' },
      { key: 'directions-3', text: 'Ask a stranger for the time, looking them in the eye.' },
    ],
  },
  {
    key: 'compliment',
    text: 'Give a stranger a genuine compliment (shoes, dog, jacket).',
    or: [
      { key: 'compliment-2', text: 'Tell a friend or colleague one thing they do well.' },
      { key: 'compliment-3', text: 'Write a good review for someone who did good work.' },
    ],
  },
  {
    key: 'gym',
    text: 'Ask someone at the gym how many sets they have left, or for a spot.',
    or: [
      { key: 'gym-2', text: 'Ask someone who trains better than you for one tip.' },
      { key: 'gym-3', text: 'Say hi to someone you always see and never talk to.' },
    ],
  },
  {
    key: 'message',
    text: 'Message a friend you haven’t talked to in a while and suggest meeting up.',
    or: [
      { key: 'message-2', text: 'Answer the message you have been putting off, and ask how they are.' },
      { key: 'message-3', text: 'Send an old photo to the friend who is in it.' },
    ],
  },
  {
    key: 'call',
    text: 'Call (don’t text) a friend or family member just to talk.',
    or: [
      { key: 'call-2', text: 'Send two people a voice message instead of a text.' },
      { key: 'call-3', text: 'Make the call you have been putting off (a booking, a doctor, a bill).' },
    ],
  },
  {
    key: 'small-talk',
    text: 'Start a 2-minute conversation with someone in a queue or a class.',
    or: [
      { key: 'small-talk-2', text: 'Talk to someone in a lift, a waiting room or at a bus stop.' },
      { key: 'small-talk-3', text: 'Ask a colleague or classmate about their weekend, and then one more thing about it.' },
    ],
  },
  {
    key: 'invite',
    text: 'Invite someone to do something: coffee, a walk, the gym.',
    or: [
      { key: 'invite-2', text: 'Say yes to the next plan someone suggests.' },
      { key: 'invite-3', text: 'Share a meal with someone, phones away.' },
    ],
  },
  {
    key: 'event',
    text: 'Go to an event or group activity where you know almost no one.',
    or: [
      { key: 'event-2', text: 'Go alone to a café, the cinema or a class, and stay.' },
      { key: 'event-3', text: 'Try one session of something new: a sport, a course, a game night.' },
    ],
  },
  {
    key: 'opinion',
    text: 'Share your honest opinion in a group conversation instead of agreeing.',
    or: [
      { key: 'opinion-2', text: 'Say no to something you don’t want to do, without an excuse.' },
      { key: 'opinion-3', text: 'Ask a question out loud in a class, a meeting or a group.' },
    ],
  },
  {
    key: 'ask-out',
    text: 'Ask for what you want: a number, a date, a favour. A no is still a win.',
    or: [
      { key: 'ask-out-2', text: 'Ask for a discount, a better table or an upgrade.' },
      { key: 'ask-out-3', text: 'Tell someone something you have been wanting to say.' },
    ],
  },
];

/** The harder half, which keeps going round once you've climbed them all. */
const SOCIAL_AGAIN = SOCIAL_LADDER.slice(SOCIAL_LADDER.length / 2);
const challengeOf = (key) => SOCIAL_LADDER.flatMap((c) => [c, ...c.or]).find((c) => c.key === key);

/**
 * This week's challenge, and how you did if it's already logged. `of` is null once the ladder is behind you. `other`: the one a
 * swap would give, or null when it can't be swapped: once a week, and never two weeks in a row (`rested`: it was last week).
 */
export function socialThisWeek(state, today) {
  const log = state.social?.log || [];
  const swaps = state.social?.swaps || [];
  const monday = weekStart(today);
  const done = log.find((e) => e.day >= monday && e.day <= today) || null;
  // Every attempt moves you up the ladder.
  const before = log.filter((e) => e.day < monday).length;
  const step = SOCIAL_LADDER[before] || SOCIAL_AGAIN[(before - SOCIAL_LADDER.length) % SOCIAL_AGAIN.length];
  const swapped = swaps.find((e) => e.day >= monday && e.day <= today);
  const last = shiftDay(monday, -7);
  const rested = !swapped && swaps.some((e) => e.day >= last && e.day < monday);
  const challenge = challengeOf(done?.key) || challengeOf(swapped?.key) || step;
  return {
    challenge,
    done,
    rested,
    other: done || swapped || rested ? null : step.or[swaps.length % step.or.length],
    step: before + 1,
    of: before < SOCIAL_LADDER.length ? SOCIAL_LADDER.length : null,
  };
}

const IGNORED = 21; // days without one done: from then on the card is a line, until you open it

/**
 * How this week's challenge shows: 'card', 'line', or null in the week you started, which has enough to set up. One you took
 * back this week (`undone`) is a card again whatever the rest says: it was there a moment ago.
 */
export function socialShows(state, today) {
  const { log = [], undone } = state.social || {};
  const monday = weekStart(today);
  if (undone >= monday || log.some((e) => e.day >= monday && e.day <= today)) return 'card';
  if ((state.program?.startDay ?? today) >= monday) return null;
  const since = shiftDay(today, -IGNORED);
  return (state.program?.judgeFrom ?? today) < since && !log.some((e) => e.day > since) ? 'line' : 'card';
}

/** The first week whose challenge can cost you something: the one after you heard of it. */
export const socialStart = (today) => shiftDay(weekStart(today), 7);

/**
 * Whether the week that ended on `sunday` went by without its challenge. A week you spent mostly away isn't asked for one,
 * nor is any before `social.from`, nor the one you started in.
 */
export function socialMissed(state, sunday, away = () => false) {
  const monday = shiftDay(sunday, -6);
  if (weekStart(sunday) !== monday || monday < (state.social?.from ?? '9') || monday <= (state.program?.startDay ?? '9')) return false;
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
  return days.filter((d) => away(d)).length < 4 && !(state.social.log || []).some((e) => e.day >= monday && e.day <= sunday);
}

export const HAIRCUT_EVERY = 28;

/** Places and names that are a haircut and nothing else. */
const HAIRCUT = /\b(hair ?cuts?|corte de cabelo|barber|barber ?shops?|barbearias?|barbeir[oa]s?|cabeleireir[oa]s?|hairdressers?|hair (salon|studio))\b/;
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** The day of your last haircut: the one you said, or one you paid for after saying it. Null until you say the first. */
export function lastHaircut(state) {
  if (!state.haircut) return null;
  const said = state.haircutSaid ?? state.haircut;
  return (state.money?.log || []).reduce((last, e) => (e.cat === 'care' && e.day > said && e.day > last && HAIRCUT.test(plain(e.note)) ? e.day : last), state.haircut);
}

/** Days since the last haircut and whether one is due (null until you log one). */
export function haircutStatus(state, today) {
  const last = lastHaircut(state);
  if (!last) return null;
  const since = daysBetween(last, today);
  return { last, since, due: since >= HAIRCUT_EVERY, dueOn: dayKey(addDays(parseDay(last), HAIRCUT_EVERY)) };
}

export const FOCUS_MIN = 25;
export const BREAK_MIN = 5;
/** Focus length you can pick, in minutes: from 15 (shorter blocks would make XP too cheap) to 2 hours. */
export const FOCUS_RANGE = { min: 15, max: 120, step: 5 };
export const FOCUS_PRESETS = [15, 25, 45, 60, 90];

/** Your focus length (prefs.focusMin), 25 minutes until you change it. */
export const focusMinutes = (state) => state.prefs?.focusMin || FOCUS_MIN;
/** Longer blocks earn a longer break. */
export const breakMinutes = (focusMin) => (focusMin >= 50 ? 10 : BREAK_MIN);

/** The minutes in a day's focus blocks. The ones from before minutes were kept count as FOCUS_MIN each. */
export const focusTimeOn = (state, day) => state.focusTime?.[day] ?? FOCUS_MIN * (state.focus?.[day] || 0);

/** `focus` and `focusTime` with a finished block in them: it counts for the day it ended on. */
export function withBlock(state, { startedAt, endsAt }) {
  const day = dayKey(new Date(endsAt));
  return {
    focus: { ...state.focus, [day]: (state.focus?.[day] || 0) + 1 },
    focusTime: { ...state.focusTime, [day]: focusTimeOn(state, day) + Math.round((endsAt - startedAt) / 60000) },
  };
}

const DAY = 24 * 60 * 60 * 1000;

/** Money a quit has saved (null without a daily cost). A slip restarts the clock, not this: `kept` is from the runs before. */
export function moneySaved(quit, nowMs) {
  if (!(quit.perDay > 0)) return null;
  return (quit.kept || 0) + Math.floor((nowMs - quit.startedAt) / DAY) * quit.perDay;
}

/** Quit-timer milestones, in days. */
export const QUIT_MILESTONES = [
  { days: 1, label: '1 day' },
  { days: 3, label: '3 days' },
  { days: 7, label: '1 week' },
  { days: 14, label: '2 weeks' },
  { days: 30, label: '1 month' },
  { days: 60, label: '2 months' },
  { days: 90, label: '3 months' },
  { days: 180, label: '6 months' },
  { days: 270, label: '9 months' },
  { days: 365, label: '1 year' },
  { days: 730, label: '2 years' },
];

/** The next milestone of a quit after `nowMs`: { label, at } or null. */
export function nextQuitMilestone(quit, nowMs) {
  const m = QUIT_MILESTONES.find((x) => quit.startedAt + x.days * DAY > nowMs);
  return m ? { label: m.label, at: quit.startedAt + m.days * DAY } : null;
}

/**
 * A milestone reached in the last two days that hasn't had its party yet: { id, name, label, at } or null.
 * An older one is old news: a party a week late would feel off.
 */
export function quitToCheer(quits, nowMs) {
  for (const q of quits) {
    const m = [...QUIT_MILESTONES].reverse().find((x) => q.startedAt + x.days * DAY <= nowMs);
    const at = m ? q.startedAt + m.days * DAY : 0;
    if (m && nowMs - at < 2 * DAY && q.cheered !== at) return { id: q.id, name: q.name, label: m.label, at };
  }
  return null;
}

/** "12d 4h", "5h 20m" or "18m". */
export function shortClean(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
