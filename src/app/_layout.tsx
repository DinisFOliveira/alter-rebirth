import { PixelifySans_600SemiBold, PixelifySans_700Bold, useFonts } from '@expo-google-fonts/pixelify-sans';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AlertHost } from '../features/alertBox';
import BoardSync from '../features/BoardSync';
import CrashScreen from '../features/CrashScreen';
import HealthSync from '../features/HealthSync';
import { NowProvider } from '../features/now';
import { StoreProvider } from '../features/store';
import { colors } from '../features/theme';
import ShortcutsSync from '../features/ShortcutsSync';
import WatchSync from '../features/WatchSync';
import LiveTimer from '../features/LiveTimer';
import WidgetSync from '../features/WidgetSync';

SplashScreen.preventAutoHideAsync();

// Opening the app straight on a sheet (a reload on the web) still puts the app underneath it.
export const unstable_settings = { initialRouteName: 'index' };

/** Shown in place of the app if it breaks, instead of closing it (see CrashScreen.js). */
export { CrashScreen as ErrorBoundary };

function Busy() {
  const box = useRef<any>(null);
  useEffect(() => {
    let y = 0;
    const t = setInterval(() => {
      y = y ? 0 : 1;
      box.current?.scrollTo({ y, animated: false });
      const end = performance.now() + 40;
      while (performance.now() < end);
    }, 60);
    return () => clearInterval(t);
  }, []);
  return <ScrollView ref={box} style={{ position: 'absolute', top: 60, left: 20, width: 40, height: 40, backgroundColor: 'red' }}><View style={{ height: 200 }} /></ScrollView>;
}

export default function RootLayout() {
  // The pixel font (features/theme.js). If it fails to load, the app still opens in the system font.
  const [loaded, error] = useFonts({ PixelifySans_600SemiBold, PixelifySans_700Bold });
  const ready = loaded || !!error;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    // Swipe actions on food rows (features/SwipeRow.js) need the gesture handler's root.
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
    <SafeAreaProvider>
      <StoreProvider>
        <NowProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Screen name="index" />
            {/* Every sheet in the app (features/sheets.js): a native form sheet, like Macros. */}
            <Stack.Screen
              name="sheet/[id]"
              options={({ route }) => {
                const half = Number((route.params as { half?: string } | undefined)?.half) || 0;
                return {
                presentation: 'formSheet',
                // A "half" sheet opens at about half height (like Macros' Copy) and can be pulled up.
                sheetAllowedDetents: half ? [half, 1] : [1],
                sheetGrabberVisible: true,
                sheetCornerRadius: 24,
                contentStyle: { backgroundColor: colors.bg },
                };
              }}
            />
          </Stack>
          <AlertHost />
          <Busy />
          <WidgetSync />
          <WatchSync />
          <ShortcutsSync />
          <LiveTimer />
          <HealthSync />
          <BoardSync />
        </NowProvider>
      </StoreProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
