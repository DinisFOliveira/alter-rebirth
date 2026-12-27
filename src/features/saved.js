/**
 * Where your data is kept on this phone: one key has everything, and another how it was the first time you
 * opened the app each day. So a save that went wrong, or an update that can't read it, costs a day at most.
 */
import AsyncStorage from './phoneStorage';
import { dayKey } from './dates';

const KEY = 'alter-rebirth-state-v2';
const COPY_KEY = `${KEY}-copy`;
const COPY_DAY_KEY = `${KEY}-copy-day`;
const UNREAD_KEY = `${KEY}-unread`; // what was there when it couldn't be read

// Only in development (Expo Go and localhost): made-up data to try the app with, in a place of its own. Yours is
// never touched by it, and a build has none of this (see demo.js).
const DEMO_KEY = `${KEY}-demo`;
const DEMO_OFF_KEY = `${KEY}-demo-off`;
const DEMO_GREAT_KEY = `${KEY}-demo-great`;
const GREAT_MARK = ' great';

const RETRY_MS = 500;

/** Reads a key. It asks again for as long as the phone says no: it may still be locked when the app starts. */
export async function read(key) {
  for (;;) {
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
}

function open(text, migrate) {
  if (!text) return null;
  try {
    return migrate(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * Your data: { state, from, text, day }. from: 'saved'; 'copy' when it couldn't be read and this is how it
 * was on `day`; 'lost' when there was no copy either (state is null); 'new' when there was nothing yet.
 * What can't be read is never thrown away: see readUnread.
 */
export async function loadSaved(migrate) {
  if (__DEV__ && (await demoOn())) return loadDemo(migrate);
  const text = await read(KEY);
  const state = open(text, migrate);
  if (state) return { state, from: 'saved', text };
  if (text) await AsyncStorage.setItem(UNREAD_KEY, text).catch(() => {});
  const copy = open(await read(COPY_KEY), migrate);
  if (copy) return { state: copy, from: 'copy', day: await read(COPY_DAY_KEY) };
  return { state: null, from: text ? 'lost' : 'new' };
}

/** state.demo marks the made-up data, so it can't end up over yours whatever was switched meanwhile. */
export const save = (state) => AsyncStorage.setItem(__DEV__ && state.demo ? DEMO_KEY : KEY, JSON.stringify(state)).catch(() => {});

const demoOn = async () => !(await read(DEMO_OFF_KEY));

/** New every day, and whenever there is more to show; during the day it keeps what you do with it. */
async function loadDemo(migrate) {
  const { DEMO_VERSION, GREAT, demoState } = require('./demo');
  const great = !!(await read(DEMO_GREAT_KEY));
  const stamp = `${DEMO_VERSION} ${dayKey()}${great ? GREAT_MARK : ''}`;
  const kept = open(await read(DEMO_KEY), migrate);
  return { state: kept?.demo === stamp ? kept : demoState(migrate, stamp, undefined, undefined, great ? GREAT : undefined), from: 'demo' };
}

/** Whether it is of someone who does nearly everything, with every alter reached. */
export const isGreatDemo = (state) => !!state.demo?.endsWith(GREAT_MARK);
/** That one, or the usual one, from the next start of the app. */
export const setGreatDemo = (on) => (on ? AsyncStorage.setItem(DEMO_GREAT_KEY, '1') : AsyncStorage.removeItem(DEMO_GREAT_KEY));

/** Made-up data on or off, from the next start of the app. */
export const setDemo = (on) => (on ? AsyncStorage.removeItem(DEMO_OFF_KEY) : AsyncStorage.setItem(DEMO_OFF_KEY, '1'));
/** Other made-up data from the next start of the app. */
export const newDemo = () => AsyncStorage.removeItem(DEMO_KEY);

let forgotten = false; // everything was erased since the app opened: what it read then isn't kept any more

/** Keeps the day's copy: `text` as it was read, once the app has shown it can open with it. */
export async function keepCopy(text) {
  const today = dayKey();
  if (forgotten || (await read(COPY_DAY_KEY)) === today) return;
  try {
    await AsyncStorage.setItem(COPY_KEY, text);
    await AsyncStorage.setItem(COPY_DAY_KEY, today);
  } catch {
    // No room for a second one: the data itself is what matters.
  }
}

export const readSaved = async () => read(__DEV__ && (await demoOn()) ? DEMO_KEY : KEY);
export const readUnread = () => read(UNREAD_KEY);
/** The day of the copy, or null without one. */
export const copyDay = async () => (!(__DEV__ && (await demoOn())) && (await read(COPY_KEY)) ? read(COPY_DAY_KEY) : null);

/**
 * Goes back to the day's copy. What was there takes its place, so going back again returns to it: when that
 * didn't help, it was the app that broke and not your data.
 */
export async function goBackToCopy() {
  const [now, copy] = [await read(KEY), await read(COPY_KEY)];
  if (!copy) return;
  if (now) await AsyncStorage.setItem(UNREAD_KEY, now);
  // The copy is replaced last: with no room left halfway, both are still there.
  await AsyncStorage.setItem(KEY, copy);
  if (!now) return;
  await AsyncStorage.setItem(COPY_KEY, now);
  await AsyncStorage.setItem(COPY_DAY_KEY, dayKey());
}

/** Starting over means it: the copies go too. */
export function forgetCopies() {
  forgotten = true;
  return Promise.all([COPY_KEY, COPY_DAY_KEY, UNREAD_KEY].map((key) => AsyncStorage.removeItem(key))).catch(() => {});
}
