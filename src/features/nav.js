import { createContext, useCallback, useContext } from 'react';

/**
 * Opens a tab from inside a screen: openTab('train'). openTab('review') and openTab('spend', { ... })
 * open those sheets over it. Provided by app/index.tsx.
 * @type {import('react').Context<((key: any, what?: object) => void) | null>}
 */
export const TabContext = createContext(/** @type {((key: any, what?: object) => void) | null} */ (null));

/**
 * Hears a page's scrolling, so the tab bar shrinks while you scroll down and grows back when you
 * scroll up, like Instagram's. Provided by app/index.tsx.
 * @type {import('react').Context<((e: any) => void) | null>}
 */
export const BarScrollContext = createContext(/** @type {((e: any) => void) | null} */ (null));

/**
 * The tab a page belongs to. Provided by app/index.tsx.
 * @type {import('react').Context<string | null>}
 */
export const PageContext = createContext(/** @type {string | null} */ (null));

/**
 * Whether this is on the page you see. The pages stay loaded behind each other, and what moves on one that nobody looks at
 * only wears the battery out.
 */
export const SeenContext = createContext(true);

/** tab -> its main ScrollView */
const pages = new Map();

/** A tab's main ScrollView. */
export const pageView = (key) => pages.get(key);

/** Down (or up) a tab's page to `y`, counted from the start of what's in it. */
export const scrollPageTo = (key, y) => pages.get(key)?.scrollTo?.({ y: Math.max(0, y), animated: true });

/** Back to the top of a tab's page: what tapping the open tab does on an iPhone. */
export const scrollPageToTop = (key) => scrollPageTo(key, 0);

/** Spread on a page's main ScrollView: <ScrollView {...useBarScroll()}>. */
export function useBarScroll() {
  const onScroll = useContext(BarScrollContext);
  const page = useContext(PageContext);
  const ref = useCallback(
    (view) => {
      if (view) pages.set(page, view);
      else pages.delete(page);
    },
    [page]
  );
  return onScroll ? { onScroll, scrollEventThrottle: 16, ref } : {};
}
