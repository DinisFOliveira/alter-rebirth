import { useEffect, useRef } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { ALTER_IMAGES, VERSION } from './alterImages';
import { addDays, dayKey, parseDay } from './dates';
import { useHealth } from './health';
import { useNow } from './now';
import { useStore } from './store';
import { alterLook, habitGroups, todayProps } from './widgetData';

// Only the installed iPhone app has widgets: Expo Go doesn't, and the web gets WidgetSync.js instead.
const HAS_WIDGETS = !!requireOptionalNativeModule('ExpoWidgets');

/** Puts a figure in the folder the widgets can read (once) and gives its address; '' if it can't. */
async function sharedFigure(folder, figure) {
  try {
    const file = new File(folder, `alter-v${VERSION}-${figure}.png`);
    if (!file.exists) {
      const asset = await Asset.fromModule(ALTER_IMAGES[figure]).downloadAsync();
      await new File(asset.localUri || asset.uri).copy(file);
    }
    return file.uri;
  } catch {
    return '';
  }
}

async function updateWidgets(state, today, counts) {
  // Loaded here, never at the top: importing them without the native module crashes the app.
  const { widgetsDirectory } = require('expo-widgets');
  const TodayWidget = require('../widgets/TodayWidget').default;
  const AlterWidget = require('../widgets/AlterWidget').default;
  const HabitsWidget = require('../widgets/HabitsWidget').default;
  require('../widgets/ShortcutsWidget');

  // Now, and what each of the next days starts with, so midnight passes without opening the app.
  const days = [1, 2, 3].map((n) => addDays(parseDay(today), n));
  const now = new Date();
  TodayWidget.updateTimeline([{ date: now, props: todayProps(state, today) }, ...days.map((date) => ({ date, props: todayProps(state, dayKey(date)) }))]);

  const looks = [
    { date: now, look: alterLook(state, today, today) },
    { date: days[0], look: alterLook(state, dayKey(days[0]), today) },
  ];
  const entries = [];
  for (const { date, look } of looks) {
    const image = widgetsDirectory ? await sharedFigure(widgetsDirectory, look.figure) : '';
    entries.push({ date, props: { image, label: look.label, glow: look.glow } });
  }
  AlterWidget.updateTimeline(entries);

  HabitsWidget.updateTimeline(
    [now, ...days].map((date) => ({ date, props: { groups: habitGroups(state, dayKey(date), counts), empty: 'No habits yet. Tap to add some.' } }))
  );
}

/** Keeps the Home Screen widgets showing what the app knows. Draws nothing. */
export default function WidgetSync() {
  const { state } = useStore();
  const { counts } = useHealth();
  const today = dayKey(useNow());
  const shown = useRef('');
  useEffect(() => {
    if (!HAS_WIDGETS || !state) return undefined;
    // A little after the last change, and only when something the widgets show is different.
    const id = setTimeout(() => {
      const key = JSON.stringify([today, todayProps(state, today), alterLook(state, today, today), habitGroups(state, today, counts)]);
      if (key === shown.current) return;
      shown.current = key;
      updateWidgets(state, today, counts).catch(() => {
        shown.current = '';
      });
    }, 500);
    return () => clearTimeout(id);
  }, [state, today, counts]);
  return null;
}
