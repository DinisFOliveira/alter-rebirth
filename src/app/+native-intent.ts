import { openWidgetLink } from '../features/links';
import { openSpendLink } from '../features/spendLink';

/** Links from the widgets, and spends from Apple Pay, are actions, not screens: the app stays (or opens) on its one screen. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (openWidgetLink(path) || openSpendLink(path)) return initial ? '/' : null;
  return path;
}
