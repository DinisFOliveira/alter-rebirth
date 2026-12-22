import { openWidgetLink } from '../features/links';

/** Links from the widgets are actions, not screens: the app stays (or opens) on its one screen. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (openWidgetLink(path)) return initial ? '/' : null;
  return path;
}
