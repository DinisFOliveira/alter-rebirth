import { createContext } from 'react';

/**
 * Opens a tab from inside a screen: openTab('train'). Provided by app/index.tsx.
 * @type {import('react').Context<((key: any) => void) | null>}
 */
export const TabContext = createContext(/** @type {((key: any) => void) | null} */ (null));
