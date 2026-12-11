import { createContext, useContext } from 'react';

/**
 * Opens a tab from inside a screen: openTab('train'). Provided by app/index.tsx.
 * @type {import('react').Context<((key: any) => void) | null>}
 */
export const TabContext = createContext(/** @type {((key: any) => void) | null} */ (null));

/**
 * Hears a page's scrolling, so the tab bar shrinks while you scroll down and grows back when you
 * scroll up, like Instagram's. Provided by app/index.tsx.
 * @type {import('react').Context<((e: any) => void) | null>}
 */
export const BarScrollContext = createContext(/** @type {((e: any) => void) | null} */ (null));

/** Spread on a page's main ScrollView: <ScrollView {...useBarScroll()}>. */
export function useBarScroll() {
  const onScroll = useContext(BarScrollContext);
  return onScroll ? { onScroll, scrollEventThrottle: 16 } : {};
}
