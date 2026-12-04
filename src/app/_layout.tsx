import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NowProvider } from '../features/now';
import { StoreProvider } from '../features/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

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
