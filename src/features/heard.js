/**
 * What your alter said lately, so it doesn't say it again: { line: day }. It is not part of your data (no backup, no
 * redraw): losing it only means hearing a line twice. The words of a line are kept, never the habit in it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'alter-rebirth-heard';
const KEPT = 400;

let said = {};
AsyncStorage.getItem(KEY)
  .then((text) => {
    said = { ...JSON.parse(text || '{}'), ...said };
  })
  .catch(() => {});

export const heard = () => said;

/** `keep` is false with the made-up data on: its first times must not use up yours. */
export function hear(line, day, keep = true) {
  const kept = Object.entries({ ...said, [line]: day }).sort((a, b) => (a[1] < b[1] ? 1 : -1)).slice(0, KEPT);
  said = Object.fromEntries(kept);
  if (keep) AsyncStorage.setItem(KEY, JSON.stringify(said)).catch(() => {});
}
