import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { ALTER_IMAGES, VERSION } from './alterImages';
import { addDays, dayKey, parseDay } from './dates';
import { HABIT_ICONS, VERSION as ICONS_VERSION } from './habitIcons';
import { onAppFront, useHealth } from './health';
import { useMoneyShown } from './moneyLock';
import { useNow } from './now';
import { celebrate } from './Party';
import { progression } from './progression';
import { useStore } from './store';
import { showToast } from './toast';
import { withWater } from './water';
import { alterLook, alterMoments, alterNight, habitGroups, streakProps, todayProps, walletProps } from './widgetData';
import { readTaps, withTaps } from './widgetTicks';

// Only the installed iPhone app has widgets: Expo Go doesn't, and the web gets WidgetSync.js instead.
const HAS_WIDGETS = !!requireOptionalNativeModule('ExpoWidgets');

/** What you touched on the habits widget since the last time it was read, oldest first. */
let readUntil = 0;
async function newTaps() {
  try {
    const taps = readTaps(await require('../widgets/HabitsWidget').default.getTimeline(), readUntil);
    if (taps.length) readUntil = taps[taps.length - 1].at;
    return taps;
  } catch {
    return [];
  }
}

/** Ticks from the widget get the same cheer as the ones in the app, once you are back. */
function cheer(was, next, today) {
  const [a, b] = [progression(was, today), progression(next, today)];
  const gain = (b.earned[today] ?? 0) - (a.earned[today] ?? 0);
  if (b.todayPerfect && !a.todayPerfect) celebrate({ key: `perfect-${today}`, emoji: '🔥', title: 'Perfect day', sub: `Habit XP ×${a.multiplier.toFixed(2)} today` });
  else if (gain > 0) showToast(`+${gain} XP  ·  from the widget`);
}

/** Puts a picture in the folder the widgets can read (once) and gives its address; '' if it can't. */
async function sharedPicture(folder, name, picture) {
  if (!folder || !picture) return '';
  try {
    const file = new File(folder, name);
    if (!file.exists) {
      const asset = await Asset.fromModule(picture).downloadAsync();
      await new File(asset.localUri || asset.uri).copy(file);
    }
    return file.uri;
  } catch {
    return '';
  }
}

async function updateWidgets(state, today, counts, shownUntil) {
  // Loaded here, never at the top: importing them without the native module crashes the app.
  const { widgetsDirectory } = require('expo-widgets');
  const TodayWidget = require('../widgets/TodayWidget').default;
  const AlterWidget = require('../widgets/AlterWidget').default;
  const HabitsWidget = require('../widgets/HabitsWidget').default;
  const MoneyWidget = require('../widgets/MoneyWidget').default;
  const StreakWidget = require('../widgets/StreakWidget').default;
  require('../widgets/ShortcutsWidget');

  // Now, and what each of the next days starts with, so midnight passes without opening the app.
  const days = [1, 2, 3].map((n) => addDays(parseDay(today), n));
  const now = new Date();
  TodayWidget.updateTimeline([{ date: now, props: todayProps(state, today) }, ...days.map((date) => ({ date, props: todayProps(state, dayKey(date)) }))]);

  // At midnight "09:12" becomes "yesterday", and a day later its date. Shown with Face ID, it blurs again by itself.
  const blurs = new Date(shownUntil);
  const moments = [now, days[0], days[1], ...(blurs > now ? [blurs] : [])].sort((a, b) => a - b);
  MoneyWidget.updateTimeline(moments.map((date) => ({ date, props: walletProps(state, dayKey(date), date < blurs) })));
  StreakWidget.updateTimeline([now, ...days].map((date) => ({ date, props: streakProps(state, dayKey(date)) })));

  const entries = [];
  for (const { date, day, asleep } of alterMoments(state, now)) {
    const look = alterLook(state, day, today, asleep);
    const image = await sharedPicture(widgetsDirectory, `alter-v${VERSION}-${look.figure}.webp`, ALTER_IMAGES[look.figure]);
    entries.push({ date, props: { image, label: asleep ? `${look.label}, asleep` : look.label, glow: look.glow, asleep } });
  }
  AlterWidget.updateTimeline(entries);

  const habitDays = [now, ...days].map((date) => ({ date, groups: habitGroups(state, dayKey(date), counts) }));
  const icons = {};
  for (const { icon } of habitDays.flatMap((d) => d.groups).flatMap((g) => g.habits)) {
    if (icon) icons[icon] ??= await sharedPicture(widgetsDirectory, `habit-v${ICONS_VERSION}-${icon}.png`, HABIT_ICONS[icon]);
  }
  HabitsWidget.updateTimeline(
    habitDays.map(({ date, groups }) => ({
      date,
      props: {
        day: dayKey(date),
        taps: [],
        groups: groups.map((g) => ({ ...g, habits: g.habits.map((h) => ({ ...h, icon: icons[h.icon] || '' })) })),
        empty: 'No habits yet. Tap to add some.',
      },
    }))
  );
}

/** Keeps the Home Screen widgets showing what the app knows. Draws nothing. */
export default function WidgetSync() {
  const { state, applyTaps } = useStore();
  const { counts: health } = useHealth();
  const today = dayKey(useNow());
  const moneyShown = useMoneyShown();
  const shown = useRef('');
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });
  const ready = !!state;

  /** Puts what was touched on the widget in the state. True when that changed it: the widgets are then written again anyway. */
  const take = async () => {
    const taps = await newTaps();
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

  useEffect(() => {
    if (!HAS_WIDGETS || !state) return undefined;
    // A little after the last change, and only when something the widgets show is different.
    const id = setTimeout(async () => {
      // Never written over before they are read.
      if (await take()) return;
      const counts = withWater(health, state, today);
      const key = JSON.stringify([
        today,
        todayProps(state, today),
        alterLook(state, today, today),
        alterNight(state),
        habitGroups(state, today, counts),
        walletProps(state, today),
        state.prefs?.hideMoney && moneyShown,
        streakProps(state, today),
      ]);
      if (key === shown.current) return;
      shown.current = key;
      updateWidgets(state, today, counts, moneyShown).catch(() => {
        shown.current = '';
      });
    }, 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, today, health, moneyShown]);
  return null;
}
