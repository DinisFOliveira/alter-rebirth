import { openSpendLink } from '../features/spendLink';

/** A spend from Apple Pay is an action, not a screen: the app stays (or opens) on its one screen. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (openSpendLink(path)) return initial ? '/' : null;
  return path;
}
