import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import Frame, { accountStyles as styles, Safe, Steps, updatedText } from './AccountFrame';
import { Button, Card, IconButton, KEYBOARD_DONE, Segments } from './components';
import { checkAddress, checkPrices, placesOf } from './crypto';
import { amountText, coinInfo, COINS, heldIn, holdings, looksSecret, netInfo, parseAmount, readAddress, shortAddress } from './cryptoData';
import { dayKey } from './dates';
import { eur } from './money';
import { askDelete, Chip, moneyStyles as ui } from './moneyUi';
import { useNow } from './now';
import { useStore } from './store';
import { colors, numBold } from './theme';

const SECRET = 'Stop: that looks like a seed phrase or a private key. The app threw it away. Never give it to any app, site or person. The address is under Receive.';
const HOW = ['In the Tangem app, tap a coin and then Receive.', 'Copy the address and paste it here.'];

/** Follow a public address, or type how much of a coin you have. `edit`: a typed coin being changed. */
export function AddCoins({ edit, onDone, onClose, onBack }) {
  const { addCoins } = useStore();
  const [mode, setMode] = useState(edit ? 'amount' : 'address');
  const [text, setText] = useState('');
  const [coin, setCoin] = useState(edit?.coin || 'btc');
  const [amount, setAmount] = useState(edit ? String(edit.amount) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const found = readAddress(text);
  const n = parseAmount(amount);
  const ready = mode === 'address' ? !!found?.net : n != null;

  const write = (next) => {
    const secret = looksSecret(next);
    setText(secret ? '' : next);
    setError(secret ? SECRET : null);
  };
  const paste = async () => write((await Clipboard.getStringAsync().catch(() => '')).slice(0, 400));

  const add = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      let source = { coin, amount: n };
      if (mode === 'address') {
        const { net, address } = found;
        source = { net, address, held: (await checkAddress(net, address)).held };
      }
      const has = Object.entries(heldIn(source)).filter(([, v]) => v > 0);
      addCoins(source, await checkPrices(has.map(([key]) => key)));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Frame title={edit ? coinInfo(coin).name : 'Tangem'} onClose={onClose} onBack={busy ? undefined : onBack}>
      {edit ? null : (
        <Segments
          options={[
            ['address', 'Follow an address'],
            ['amount', 'Type an amount'],
          ]}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setError(null);
          }}
        />
      )}
      {mode === 'address' ? (
        <Card>
          <Steps items={HOW} />
          <TextInput
            value={text}
            onChangeText={write}
            placeholder="Address"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Public address"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            textContentType="none"
            multiline
            style={[ui.input, { marginTop: 16 }]}
          />
          <View style={ui.chips}>
            <Chip label={text ? 'Paste again' : 'Paste'} onPress={paste} />
          </View>
          {found ? (
            <Text style={[ui.line, { color: found.net ? colors.accent2 : colors.fire }]} accessibilityLiveRegion="polite">
              {found.net ? `✓ ${netInfo(found.net).name} address. It finds ${netInfo(found.net).finds}.` : found.error}
            </Text>
          ) : null}
        </Card>
      ) : (
        <Card>
          {edit ? null : (
            <>
              <Text style={styles.label}>Coin</Text>
              <View style={[ui.chips, { marginBottom: 16 }]}>
                {COINS.map((x) => (
                  <Chip key={x.key} role="radio" on={coin === x.key} label={x.symbol} a11y={x.name} onPress={() => setCoin(x.key)} />
                ))}
              </View>
            </>
          )}
          <Text style={styles.label}>How much {coinInfo(coin).symbol} you have</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="e.g. 0.05"
            placeholderTextColor={colors.muted}
            keyboardType="decimal-pad"
            inputAccessoryViewID={KEYBOARD_DONE}
            selectTextOnFocus
            accessibilityLabel={`How much ${coinInfo(coin).name} you have`}
            style={[ui.input, styles.value]}
          />
          <Text style={[ui.small, { marginTop: 8 }]}>The price in euros updates by itself.</Text>
        </Card>
      )}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label={busy ? 'Checking…' : edit ? 'Update' : 'Add it'} onPress={add} disabled={busy || !ready} />
      <Safe>
        An address can be looked at but never spent from. Your card, access code and seed phrase stay out of this app. To read it, the app asks that network&apos;s public service.
      </Safe>
    </Frame>
  );
}

/** What is in the wallet, where each part comes from, and how to add more. */
export default function CryptoAccount({ account: a, live, onRefresh, onClose }) {
  const { removeCoins, deleteAccount } = useStore();
  const today = dayKey(useNow());
  const [adding, setAdding] = useState(null); // {} for a new coin, or the typed one being changed
  const close = () => setAdding(null);
  if (adding) return <AddCoins edit={adding.coin ? adding : null} onDone={close} onClose={onClose} onBack={close} />;
  const coins = holdings(a);

  return (
    <Frame title={a.name} onClose={onClose}>
      <Text style={styles.total}>{eur(a.value)}</Text>
      {live?.error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {live.error}
        </Text>
      ) : null}
      <Card style={{ marginTop: 16 }}>
        {coins.map((h) => {
          const { name, symbol, color } = coinInfo(h.coin);
          return (
            <View key={h.coin} style={ui.listRow} accessible accessibilityLabel={`${name}, ${amountText(h.amount)} ${symbol}, ${h.price ? eur(h.value) : 'no price yet'}`}>
              <View style={[own.badge, { backgroundColor: `${color}24` }]}>
                <Text style={[own.symbol, { color }]} maxFontSizeMultiplier={1.1} numberOfLines={1}>
                  {symbol}
                </Text>
              </View>
              <View style={{ flex: 1, paddingVertical: 8 }}>
                <Text style={ui.listText} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={styles.sub}>
                  {amountText(h.amount)} {symbol}
                </Text>
              </View>
              <Text style={ui.listValue}>{h.price ? eur(h.value) : 'no price yet'}</Text>
            </View>
          );
        })}
        {coins.length ? null : <Text style={ui.line}>Nothing there yet.</Text>}
        <Text style={[ui.small, { marginTop: 10 }]}>
          {updatedText(a.at, today)}. {live?.note || 'It goes up and down every day: what counts is the long run.'}
        </Text>
      </Card>
      {live?.busy ? <ActivityIndicator color={colors.muted} style={{ height: 50 }} /> : <Button label="Update now" onPress={onRefresh} />}
      <Button label="＋ Add another coin" outline color={colors.accentText} onPress={() => setAdding({})} style={{ marginTop: 10, marginBottom: 20 }} />

      <Card>
        <Text style={ui.cardTitle}>Where it comes from</Text>
        {a.sources.map((s) => {
          const label = s.coin ? `${amountText(s.amount)} ${coinInfo(s.coin).symbol}` : `${netInfo(s.net).name} address`;
          const late = s.net ? placesOf(s.net).filter((p) => !s.held?.[p]) : [];
          return (
            <View key={s.id} style={ui.listRow}>
              <View style={{ flex: 1, paddingVertical: 8 }}>
                <Text style={ui.listText}>{label}</Text>
                <Text style={styles.sub}>
                  {s.coin ? 'Typed by you' : shortAddress(s.address)}
                  {late.length ? ` · still to check: ${late.join(', ')}` : ''}
                </Text>
              </View>
              {s.coin ? <IconButton icon="pencil" label={`Change ${label}`} size={18} onPress={() => setAdding(s)} /> : null}
              <IconButton
                icon="trash-outline"
                label={`Remove ${label}`}
                size={18}
                onPress={() =>
                  askDelete('Remove it from here?', `${label} leaves your wallet in this app. Nothing changes in Tangem.`, 'Remove', () => {
                    removeCoins(s.id);
                    if (a.sources.length === 1) onClose();
                  })
                }
              />
            </View>
          );
        })}
      </Card>
      <Button
        label="Remove this wallet"
        outline
        color={colors.danger}
        onPress={() =>
          askDelete('Remove this wallet?', 'It leaves this app and its total. Nothing changes in Tangem.', 'Remove', () => {
            deleteAccount(a.id);
            onClose();
          })
        }
      />
    </Frame>
  );
}

const own = StyleSheet.create({
  badge: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontSize: 11, ...numBold },
});
