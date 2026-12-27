import React, { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { nativeBuildVersion } from 'expo-application';
import { ANDROID, isNewer, NEWEST_APK, NEWEST_BUILD } from './phone';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

const EVERY = 6 * 60 * 60 * 1000;
let checked = 0; // when it was last asked
let newest = 0; // and the build it said

/** Android only: no store tells you about a new version, so the app does, in one line, until you get it or wave it away. */
export default function NewestApp() {
  const { state, setPref } = useStore();
  const [build, setBuild] = useState(newest);
  useEffect(() => {
    if (!ANDROID || __DEV__) return undefined;
    const check = async () => {
      if (Date.now() - checked < EVERY) return;
      checked = Date.now();
      try {
        newest = Number((await (await fetch(NEWEST_BUILD, { cache: 'no-store' })).json()).build) || 0;
        setBuild(newest);
      } catch {
        checked = 0; // no network: the next time you come back
      }
    };
    check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, []);
  if (!isNewer(nativeBuildVersion, build) || state.prefs?.skippedBuild === build) return null;
  return (
    <View style={styles.box}>
      <Pressable onPress={() => Linking.openURL(NEWEST_APK).catch(() => {})} accessibilityRole="button" style={({ pressed }) => [styles.main, pressed && { opacity: 0.6 }]}>
        <Ionicons name="download" size={20} color={colors.accent2} />
        <Text style={styles.text}>Get the newest version</Text>
      </Pressable>
      <Pressable onPress={() => setPref('skippedBuild', build)} accessibilityRole="button" accessibilityLabel="Not now" style={styles.close}>
        <Ionicons name="close" size={20} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.accent2, paddingLeft: 16, marginBottom: 14 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP + 6 },
  text: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  close: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
});
