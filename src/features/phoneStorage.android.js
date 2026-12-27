/**
 * Where the phone keeps what the app saves, on Android. There a value of more than about 2 MB can be written and never
 * read again, and everything you logged is one value that grows by the day. So a long one is kept in parts: the key says
 * how many there are, and key#0, key#1… have them. They are written together: either all of them are there or none.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PART = 400000;
const MARK = '#parts:';
const partOf = (key, i) => `${key}#${i}`;
const partsIn = (value) => (value?.startsWith(MARK) ? Number(value.slice(MARK.length)) || 0 : 0);

/** Cut every `size` letters, never through an emoji: half of one can't be saved. */
export function cut(text, size = PART) {
  const parts = [];
  for (let from = 0; from < text.length; ) {
    let to = Math.min(text.length, from + size);
    const last = text.charCodeAt(to - 1);
    if (to < text.length && last >= 0xd800 && last <= 0xdbff) to -= 1;
    parts.push(text.slice(from, to));
    from = to;
  }
  return parts;
}

const names = (key, from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => partOf(key, from + i));

async function get(key) {
  const value = await AsyncStorage.getItem(key);
  const count = partsIn(value);
  if (!count) return value;
  const parts = await AsyncStorage.multiGet(names(key, 0, count));
  return parts.map(([, part]) => part ?? '').join('');
}

async function set(key, text) {
  const before = partsIn(await AsyncStorage.getItem(key));
  const parts = text.length > PART ? cut(text) : [];
  if (parts.length) await AsyncStorage.multiSet([[key, `${MARK}${parts.length}`], ...parts.map((part, i) => [partOf(key, i), part])]);
  else await AsyncStorage.setItem(key, text);
  if (before > parts.length) await AsyncStorage.multiRemove(names(key, parts.length, before));
}

async function remove(key) {
  const count = partsIn(await AsyncStorage.getItem(key));
  await AsyncStorage.multiRemove([key, ...names(key, 0, count)]);
}

// One after another: two saves at once could take a part from each other.
let last = Promise.resolve();
const inTurn = (run) => {
  const done = last.then(run);
  last = done.catch(() => {});
  return done;
};

export default {
  getItem: (key) => inTurn(() => get(key)),
  setItem: (key, text) => inTurn(() => set(key, text)),
  removeItem: (key) => inTurn(() => remove(key)),
};
