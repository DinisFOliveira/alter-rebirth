import { PixelifySans_600SemiBold, PixelifySans_700Bold, useFonts } from '@expo-google-fonts/pixelify-sans';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NowProvider } from '../features/now';
import { StoreProvider } from '../features/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // The pixel font (features/theme.js). If it fails to load, the app still opens in the system font.
  const [loaded, error] = useFonts({ PixelifySans_600SemiBold, PixelifySans_700Bold });
  const ready = loaded || !!error;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider>
        <NowProvider>
          <Slot />
        </NowProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
