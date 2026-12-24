import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { shareText } from './backup';
import { Button } from './components';
import { shortDate } from './plan';
import { copyDay, goBackToCopy, readSaved } from './saved';
import { colors } from './theme';

/**
 * Instead of the app closing by itself when something breaks: your data, and ways out. It uses nothing from
 * the store, because the store may be what broke.
 */
export default function CrashScreen({ error, retry }) {
  const [day, setDay] = useState(null); // the day of the copy there is to go back to

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    copyDay().then(setDay);
  }, []);

  const save = async () => {
    const text = await readSaved();
    if (text) await shareText(text).catch((e) => Alert.alert('It could not be saved', e.message));
  };
  const goBack = async () => {
    await goBackToCopy().catch(() => {});
    retry();
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.body}>
      <Text style={styles.title} accessibilityRole="header">
        Something broke
      </Text>
      <Text style={styles.text}>Your data is still on this phone. Try again first; if it keeps happening, save a backup.</Text>
      <Button label="Try again" onPress={retry} style={styles.button} />
      <Button label="Save a backup" outline onPress={save} style={styles.button} />
      {day ? <Button label={`Go back to how it was on ${shortDate(day)}`} outline color={colors.muted} onPress={goBack} style={styles.button} /> : null}
      <Text style={styles.error} selectable>
        {String(error?.message || error)}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  body: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingVertical: 80 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  text: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 12 },
  button: { marginTop: 10 },
  error: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 24 },
});
