import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { reloadAppAsync } from 'expo';
import { Button, Card } from './components';
import { newDemo, setDemo } from './saved';
import { useStore } from './store';
import { colors } from './theme';

/** Made-up data on or off, only in development (see saved.js). Both choices start the app again. */
export default function DemoCard() {
  const { state } = useStore();
  const on = !!state.demo;
  const then = (change) => change.then(() => reloadAppAsync()).catch(() => {});
  return (
    <Card>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Made-up data</Text>
          <Text style={styles.small}>{on ? 'New every day. Yours is kept apart: switch this off to see it.' : 'You are seeing your own data.'}</Text>
        </View>
        <Switch value={on} onValueChange={(v) => then(setDemo(v))} trackColor={{ true: colors.accent }} accessibilityLabel="Made-up data" />
      </View>
      {on ? <Button label="Make up other data" outline onPress={() => then(newDemo())} style={styles.button} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 2 },
  button: { marginTop: 14 },
});
