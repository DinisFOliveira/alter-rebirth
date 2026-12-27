import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { reloadAppAsync } from 'expo';
import { Button, Card, Segments } from './components';
import { isGreatDemo, newDemo, setDemo, setGreatDemo } from './saved';
import { useStore } from './store';
import { colors } from './theme';

const PEOPLE = [
  ['usual', '75%'],
  ['great', '97%, every alter'],
];

/** Made-up data on or off, and of whom, only in development (see saved.js). Every choice starts the app again. */
export default function DemoCard() {
  const { state } = useStore();
  const on = !!state.demo;
  const who = isGreatDemo(state) ? 'great' : 'usual';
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
      {on ? (
        <>
          <View style={styles.button}>
            <Segments options={PEOPLE} value={who} onChange={(key) => key !== who && then(setGreatDemo(key === 'great'))} />
          </View>
          <Button label="Make up other data" outline onPress={() => then(newDemo())} style={styles.button} />
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 2 },
  button: { marginTop: 14 },
});
