/**
 * Taps that lead somewhere: on the Home Screen widgets (src/widgets), which open links like
 * alterrebirth://widget/scan that app/+native-intent.ts hands over here instead of treating them as
 * screens, and on notifications (reminders.js).
 *
 * Whoever shows it listens: the shell (app/index.tsx) skips the cover, opens the right tab and the sheets
 * for a spend and the review and asks for Face ID to show the wallet, the food diary (CaloriesView) opens its own, and Today scrolls to the habits
 * or opens the focus timer, and Train opens the leaderboard. A tap waits for whoever isn't on screen yet.
 */
const FOOD = ['diary', 'log', 'scan', 'quick', 'weigh'];
const TABS = new Map([
  ['alter', 'alter'],
  ['today', 'today'],
  ['habits', 'today'],
  ['focus', 'today'],
  ['review', 'today'],
  ['money', 'money'],
  ['wallet', 'money'],
  ['unblur', 'money'],
  ['spend', 'money'],
  ['workout', 'train'],
  ['friends', 'train'],
  ['progress', 'stats'],
  ...FOOD.map((a) => [a, 'train']),
]);
const listeners = { shell: null, diary: null, habits: null, focus: null, friends: null };
const waiting = { shell: null, diary: null, habits: null, focus: null, friends: null };
let tappedAt = 0;

/** Goes to what was tapped (one of TABS); `day`: the one it is about. False when it leads nowhere. */
export function goTo(action, day) {
  if (!TABS.has(action)) return false;
  tappedAt = Date.now();
  give('shell', action, day);
  if (action === 'habits' || action === 'focus' || action === 'friends') give(action, action);
  else if (FOOD.includes(action)) give('diary', action);
  return true;
}

/** Takes a widget link. False when it is some other link. */
export const openWidgetLink = (url) => goTo(/(?:^|\/)widget\/([a-z]+)/.exec(url || '')?.[1]);

function give(who, action, day) {
  if (listeners[who]) listeners[who](action, day);
  else waiting[who] = { action, day };
}

/** Listens for taps; one that came earlier is handed over at once. Returns how to stop. */
export function onTap(who, listener) {
  listeners[who] = listener;
  const tap = waiting[who];
  waiting[who] = null;
  if (tap) listener(tap.action, tap.day);
  return () => {
    if (listeners[who] === listener) listeners[who] = null;
  };
}

/** The tab a tap opens. */
export const tabFor = (action) => TABS.get(action) || null;

/** The app is opening from a tap that goes straight to its tab, no cover: which one, or null. */
export const waitingTab = () => (waiting.shell && waiting.shell.action !== 'alter' ? tabFor(waiting.shell.action) : null);

/** Something was tapped a moment ago, so coming back to the app must not cover what it opens. */
export const justTapped = () => Date.now() - tappedAt < 5000;
