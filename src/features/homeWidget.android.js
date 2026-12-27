/** The habits widget on Android's Home Screen (modules/habits-widget). Expo Go doesn't have it. */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

const home = requireOptionalNativeModule('HabitsWidget');
const missing = () => !!home && home.placed() === 0 && home.canAdd();

/** Is there none yet, and does this phone let an app offer one? Looked at again each time you come back. */
export function useCanAddWidget() {
  const [can, setCan] = useState(missing);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setCan(missing()));
    return () => sub.remove();
  }, []);
  return can;
}

/** Android asks where it goes. */
export const addWidget = () => home?.add();

/** What the widget shows, with what was touched on it: null when nothing was ever written. */
export function widgetShown() {
  try {
    return JSON.parse(home?.props() || 'null');
  } catch {
    return null;
  }
}
