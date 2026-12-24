import React, { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import Frame, { accountStyles as styles, updatedText } from './AccountFrame';
import { Card } from './components';
import { dayKey } from './dates';
import { ConnectKey, KeyButtons } from './KeyAccount';
import { moneyStyles as ui } from './moneyUi';
import { useNow } from './now';
import { useStore } from './store';
import { connectT212, forgetT212 } from './t212';
import { colors, MIN_TAP, num } from './theme';
import { amountIn } from './wallet';

const HELP = 'https://helpcentre.trading212.com/hc/en-us/articles/14584770928157-Trading-212-API-key';
const STEPS = [
  'In the Trading 212 app, open the menu ☰, then Settings and API (Beta).',
  'Make a new key. Turn on only “Account data” and “Portfolio”, and leave every order permission off.',
  'Copy the key and the secret here. The secret is only shown once.',
];

export function ConnectT212({ onClose, onBack }) {
  const { syncKeyed } = useStore();
  const [demo, setDemo] = useState(false);
  return (
    <ConnectKey
      title="Trading 212"
      steps={STEPS}
      guide={HELP}
      second="Secret"
      safe="The key stays in this iPhone's Keychain. It is never in a backup and goes nowhere but Trading 212. The app only reads: it has no way to buy or sell."
      onConnect={async (key) => syncKeyed('t212', await connectT212({ ...key, demo }))}
      onClose={onClose}
      onBack={onBack}
    >
      <View style={own.demo}>
        <Text style={[styles.label, { flex: 1 }]}>Practice account</Text>
        <Switch value={demo} onValueChange={setDemo} trackColor={{ true: colors.accent }} accessibilityLabel="Practice account" />
      </View>
    </ConnectKey>
  );
}

/** What is in it: the free cash and each position. */
export default function T212Account({ account: a, live, onRefresh, onClose }) {
  const today = dayKey(useNow());
  const [again, setAgain] = useState(false);
  const share = a.cost > 0 ? (a.result / a.cost) * 100 : null;
  if (again) return <ConnectT212 onClose={onClose} onBack={() => setAgain(false)} />;
  return (
    <Frame title={a.name} onClose={onClose}>
      <Text style={styles.total}>{amountIn(a, a.value)}</Text>
      {a.result ? (
        <Text style={[own.result, { color: a.result > 0 ? colors.accent2 : colors.danger }]}>
          {a.result > 0 ? '+' : ''}
          {amountIn(a, a.result)}
          {share != null ? ` (${share > 0 ? '+' : ''}${share.toFixed(1)}%)` : ''} on what you hold
        </Text>
      ) : null}
      {a.demo ? <Text style={[ui.small, { textAlign: 'center' }]}>Practice money: it isn&apos;t in your wallet&apos;s total.</Text> : null}
      {live?.error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {live.error}
        </Text>
      ) : null}
      <Card style={{ marginTop: 16 }}>
        <View style={ui.listRow}>
          <Text style={ui.listText}>Free cash</Text>
          <Text style={ui.listValue}>{amountIn(a, a.cash || 0)}</Text>
        </View>
        {(a.positions || []).map((p) => (
          <View key={`${p.ticker}${p.name}`} style={ui.listRow} accessible accessibilityLabel={`${p.name}, ${amountIn(a, p.value)}`}>
            <View style={{ flex: 1, paddingVertical: 6 }}>
              <Text style={ui.listText} numberOfLines={2}>
                {p.name}
              </Text>
              <Text style={styles.sub}>{p.ticker}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={ui.listValue}>{amountIn(a, p.value)}</Text>
              {p.result ? (
                <Text style={[styles.sub, num, { color: p.result > 0 ? colors.accent2 : colors.danger }]}>
                  {p.result > 0 ? '+' : ''}
                  {amountIn(a, p.result)}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
        <Text style={[ui.small, { marginTop: 10 }]}>{updatedText(a.at, today)}. It goes up and down every day: what counts is the long run.</Text>
      </Card>
      <KeyButtons account={a} live={live} onRefresh={onRefresh} onAgain={() => setAgain(true)} forget={forgetT212} onClose={onClose} />
    </Frame>
  );
}

const own = StyleSheet.create({
  demo: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP, marginTop: 14 },
  result: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 2, ...num },
});
