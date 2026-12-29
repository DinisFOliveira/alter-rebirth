/** Apple's Shortcuts app as this iPhone has it: the guides that send you there have to name the buttons you will see. */
import { Linking, Platform } from 'react-native';

/** Since iOS 27 an automation is the first block of a shortcut; before, it was made in a tab of its own. */
export const NEW_SHORTCUTS = Platform.OS !== 'ios' || !(parseInt(String(Platform.Version), 10) < 27);

/** Straight to an empty shortcut where that is the first step. */
export const OPEN_LABEL = NEW_SHORTCUTS ? 'New shortcut' : 'Open Shortcuts';
export const newShortcut = () => Linking.openURL('shortcuts://create-shortcut').catch(() => {});
export const openShortcuts = () => Linking.openURL(NEW_SHORTCUTS ? 'shortcuts://create-shortcut' : 'shortcuts://').catch(() => {});
