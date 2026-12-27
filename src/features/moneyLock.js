import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import { SecurityLevel, authenticateAsync, getEnrolledLevelAsync } from 'expo-local-authentication';

/**
 * Seeing the amounts of the Wallet while prefs.hideMoney blurs them: Face ID, or the iPhone's passcode, shows them.
 * On the widget for two minutes; in here for as long as you stay, and on coming back only within those two minutes.
 * Nothing of it is saved. A widget can't ask for Face ID, only an app on screen can: its tap opens the app, which does.
 */
const SHOWN_MS = 2 * 60000;
let until = 0; // when it hides again; 0 while hidden
let asking = null;
const listeners = new Set();
const set = (next) => {
  if (next === until) return;
  until = next;
  listeners.forEach((l) => l());
};
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

AppState.addEventListener('change', (s) => {
  if (s === 'active' && until && Date.now() > until) set(0);
});

/** When the amounts blur again on the widget, in ms; 0 while they are blurred. */
export const useMoneyShown = () => useSyncExternalStore(subscribe, () => until, () => 0);

export const hideMoney = () => set(0);

const onScreen = () =>
  AppState.currentState === 'active'
    ? Promise.resolve()
    : new Promise((done) => {
        const sub = AppState.addEventListener('change', (s) => {
          if (s !== 'active') return;
          sub.remove();
          done();
        });
      });

/** Asks the phone whether it is you: true too where there is nothing to ask with. */
export async function isYou(promptMessage) {
  // Only the installed app can use Face ID: Expo Go and the browser have nothing to ask with.
  if (Platform.OS === 'web' || isRunningInExpoGo()) return true;
  await onScreen();
  // An iPhone without a passcode has no way to tell who is there.
  if ((await getEnrolledLevelAsync()) === SecurityLevel.NONE) return true;
  return (await authenticateAsync({ promptMessage, cancelLabel: 'Cancel' })).success;
}

/** Asks who is there and shows the amounts. True when they are shown. */
export function showMoney() {
  asking ??= isYou('See your money')
    .catch(() => false)
    .then((ok) => {
      if (ok) set(Date.now() + SHOWN_MS);
      asking = null;
      return ok;
    });
  return asking;
}
