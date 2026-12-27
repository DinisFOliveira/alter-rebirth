import React, { useState } from 'react';
import { Text } from 'react-native';
import Frame, { accountStyles as styles, updatedText } from './AccountFrame';
import CoinRow from './CoinRow';
import { Card } from './components';
import { dayKey } from './dates';
import { ConnectKey, KeyButtons } from './KeyAccount';
import { connectKraken, forgetKraken } from './kraken';
import { moneyStyles as ui } from './moneyUi';
import { useNow } from './now';
import { PHONE, VAULT } from './phone';
import { useStore } from './store';
import { AccountChart } from './WorthChart';

const HELP = 'https://support.kraken.com/articles/how-to-create-an-api-key-on-kraken-pro';
const STEPS = [
  'Sign in at pro.kraken.com, tap your picture, then Settings and API.',
  'Create an API key. Under Funds turn on only “Query”, and leave everything else off.',
  'Generate it and copy both parts here. The private key is only shown once.',
];

export function ConnectKraken({ onClose, onBack }) {
  const { syncKeyed } = useStore();
  return (
    <ConnectKey
      title="Kraken"
      steps={STEPS}
      guide={HELP}
      second="Private key"
      safe={`Both parts stay in this ${PHONE}'s ${VAULT} and are never in a backup. The app only reads: it has no way to buy, sell or withdraw.`}
      onConnect={async (key) => syncKeyed('kraken', await connectKraken(key))}
      onClose={onClose}
      onBack={onBack}
    />
  );
}

/** What is in it: each coin, and the money waiting there. */
export default function KrakenAccount({ account: a, live, onRefresh, onClose }) {
  const today = dayKey(useNow());
  const [again, setAgain] = useState(false);
  const positions = a.positions || [];
  const unpriced = positions.filter((p) => p.value == null);
  if (again) return <ConnectKraken onClose={onClose} onBack={() => setAgain(false)} />;
  return (
    <Frame title={a.name} onClose={onClose}>
      <AccountChart account={a} today={today} edge={20} />
      {live?.error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {live.error}
        </Text>
      ) : null}
      <Card style={{ marginTop: 16 }}>
        {positions.map((p) => (
          <CoinRow key={p.coin} {...p} />
        ))}
        {positions.length ? null : <Text style={ui.line}>Nothing there yet.</Text>}
        <Text style={[ui.small, { marginTop: 10 }]}>
          {updatedText(a.at, today)}.{unpriced.length ? ` Without a price, so not in the total: ${unpriced.map((p) => p.symbol).join(', ')}.` : ''}
        </Text>
      </Card>
      <KeyButtons account={a} live={live} onRefresh={onRefresh} onAgain={() => setAgain(true)} forget={forgetKraken} onClose={onClose} />
    </Frame>
  );
}
