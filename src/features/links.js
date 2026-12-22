/**
 * Taps on the Home Screen widgets (src/widgets). They open links like alterrebirth://widget/scan,
 * which app/+native-intent.ts hands over here instead of treating them as screens.
 *
 * Two places listen: the shell (app/index.tsx) skips the cover and opens the right tab, and the food
 * diary (CaloriesView) opens the sheet. A tap waits for whoever isn't on screen yet.
 */
const FOOD = ['diary', 'log', 'scan', 'quick', 'weigh'];
const listeners = { shell: null, diary: null };
const waiting = { shell: null, diary: null };
let tappedAt = 0;

/** Takes a widget link. False when it is some other link. */
export function openWidgetLink(url) {
  const action = /(?:^|\/)widget\/([a-z]+)/.exec(url || '')?.[1];
  if (action !== 'alter' && !FOOD.includes(action)) return false;
  tappedAt = Date.now();
  give('shell', action);
  if (action !== 'alter') give('diary', action);
  return true;
}

function give(who, action) {
  if (listeners[who]) listeners[who](action);
  else waiting[who] = action;
}

/** Listens for taps; one that came earlier is handed over at once. Returns how to stop. */
export function onWidgetLink(who, listener) {
  listeners[who] = listener;
  const action = waiting[who];
  waiting[who] = null;
  if (action) listener(action);
  return () => {
    if (listeners[who] === listener) listeners[who] = null;
  };
}

/** The app is opening from a food shortcut: straight to the diary, no cover. */
export const foodLinkWaiting = () => FOOD.includes(waiting.shell);

/** A widget was tapped a moment ago, so coming back to the app must not cover what it opens. */
export const justTappedWidget = () => Date.now() - tappedAt < 5000;
