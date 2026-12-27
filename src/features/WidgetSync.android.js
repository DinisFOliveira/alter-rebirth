import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { dayKey } from './dates';
import { HABIT_ICONS, VERSION } from './habitIcons';
import { onAppFront, useHealth } from './health';
import { widgetShown } from './homeWidget';
import { useNow } from './now';
import { useStore } from './store';
import { withWater } from './water';
import { habitDays } from './widgetData';
import { cheer, sharedPicture } from './widgetShare';
import { readTaps, tapsTimeline, withTaps } from './widgetTicks';

// Expo Go has no widgets.
const HAS_WIDGETS = !!requireOptionalNativeModule('ExpoWidgets') && !!requireOptionalNativeModule('HabitsWidget');

/** Until when the touches on the widget were read (ms). */
let readUntil = 0;
function newTaps() {
  const taps = readTaps(tapsTimeline(widgetShown()), readUntil);
  if (taps.length) readUntil = taps[taps.length - 1].at;
  return taps;
}

async function updateWidget(days) {
  // Loaded here, never at the top: importing them without the native module crashes the app.
  const { widgetsDirectory } = require('expo-widgets');
  const HabitsWidget = require('../widgets/HabitsWidget').default;
  const icons = {};
  for (const { icon } of days.flatMap((d) => d.habits)) {
    if (icon) icons[icon] ??= await sharedPicture(widgetsDirectory, `habit-v${VERSION}-${icon}.png`, HABIT_ICONS[icon]);
  }
  const old = widgetShown();
  HabitsWidget.updateSnapshot({
    days: days.map(({ day, habits }) => ({
      day,
      habits: habits.map(({ key, name, tap, icon, emoji, done, progress }) => ({ key, name, tap, icon: icons[icon] || '', emoji, done, progress })),
    })),
    taps: [],
    empty: 'No habits yet. Tap to add some.',
    ...(old?.size && { size: old.size }),
  });
}

/** Keeps the habits widget showing what the app knows, and takes in what was ticked on it. Draws nothing. The iPhone's: WidgetSync.ios.js. */
export default function WidgetSync() {
  const { state, applyTaps } = useStore();
  const { counts: health } = useHealth();
  const today = dayKey(useNow());
  const shown = useRef('');
  const latest = useRef(state);
  const due = useRef(null); // what writes the last change on the widget
  useEffect(() => {
    latest.current = state;
  });
  const ready = !!state;

  /** Puts what was touched on the widget in the state. True when that changed it: the widget is then written again anyway. */
  const take = () => {
    const taps = newTaps();
    if (!taps.length) return false;
    shown.current = '';
    const patch = withTaps(latest.current, taps);
    if (!Object.keys(patch).length) return false;
    applyTaps(taps);
    if (taps.some((t) => t.done) && AppState.currentState === 'active') cheer(latest.current, { ...latest.current, ...patch }, dayKey());
    return true;
  };
  useEffect(() => {
    if (!HAS_WIDGETS || !ready) return undefined;
    return onAppFront(take);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Android stops the timers of an app that isn't in front: leaving right after a tick, the wait below would never end.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'background' && due.current?.());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!HAS_WIDGETS || !state) return undefined;
    // A little after the last change, and only when something the widget shows is different.
    const write = () => {
      // Never written over before they are read.
      if (take()) return;
      const days = habitDays(state, today, withWater(health, state, today));
      const key = JSON.stringify(days);
      if (key === shown.current) return;
      shown.current = key;
      updateWidget(days).catch(() => {
        shown.current = '';
      });
    };
    due.current = write;
    const id = setTimeout(write, 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, today, health]);
  return null;
}
