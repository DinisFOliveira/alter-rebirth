import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { appInfo, COUNTRIES, EVERYWHERE, homeCountry } from './accountApps';
import Frame, { accountStyles as styles, updatedText } from './AccountFrame';
import { Button, Card, KEYBOARD_DONE, LinkList, PageSheet } from './components';
import CryptoAccount, { AddCoins } from './CryptoAccount';
import KrakenAccount, { ConnectKraken } from './KrakenAccount';
import { dayKey } from './dates';
import { parseEuros } from './money';
import { askDelete, Chip, moneyStyles as ui } from './moneyUi';
import { useNow } from './now';
import { useStore } from './store';
import T212Account, { ConnectT212 } from './T212Account';
import { colors } from './theme';
import { ACCOUNT_KINDS, kindInfo } from './wallet';
import WayAccount from './WayAccount';
import { AccountChart } from './WorthChart';

/**
 * Add an account ({}), or see and change one of yours ({ id }, or { way } for an app like MB WAY). null keeps it closed. `live`: how the last
 * update of the ones that update themselves went, by kind, with its own refresh().
 */
export default function AccountSheet({ open, live, onClose }) {
  const { state } = useStore();
  const account = open?.id ? state.money.accounts.find((a) => a.id === open.id) : null;
  return (
    <PageSheet visible={!!open} onClose={onClose}>
      {!open ? null : account?.kind === 't212' ? (
        <T212Account account={account} live={live.t212} onRefresh={live.t212.refresh} onClose={onClose} />
      ) : account?.kind === 'kraken' ? (
        <KrakenAccount account={account} live={live.kraken} onRefresh={live.kraken.refresh} onClose={onClose} />
      ) : account?.kind === 'tangem' ? (
        <CryptoAccount account={account} live={live.tangem} onRefresh={live.tangem.refresh} onClose={onClose} />
      ) : account ? (
        <ByHand account={account} onClose={onClose} />
      ) : (
        <NewAccount way={open.way} live={live} onClose={onClose} />
      )}
    </PageSheet>
  );
}

/** `way`: opens on that app that moves money, already yours. */
function NewAccount({ live, way: givenWay, onClose }) {
  const { state, setWay } = useStore();
  const [kind, setKind] = useState(null);
  const [app, setApp] = useState(null); // which one, when it has a name
  const [way, setWayOpen] = useState(givenWay ?? null);
  const [linking, setLinking] = useState(false); // adding the account that app is linked to
  const [country, setCountry] = useState(() => state.money.ways[0] && COUNTRIES.find((c) => c.apps.some((a) => a.key === state.money.ways[0].app))?.key || homeCountry());
  const back = () => {
    setKind(null);
    setApp(null);
  };
  if (way && !linking) return <WayAccount app={way} onClose={onClose} onBack={givenWay ? undefined : () => setWayOpen(null)} onAccount={() => setLinking(true)} />;
  if (kind === 't212') return <ConnectT212 onClose={onClose} onBack={back} />;
  if (kind === 'kraken') return <ConnectKraken onClose={onClose} onBack={back} />;
  const tangem = state.money.accounts.find((a) => a.kind === 'tangem');
  if (kind === 'tangem') {
    // Its first coin is in: from here on it's the wallet itself.
    if (tangem) return <CryptoAccount account={tangem} live={live.tangem} onRefresh={live.tangem.refresh} onClose={onClose} />;
    return <AddCoins onDone={() => {}} onClose={onClose} onBack={back} />;
  }
  const added = (id) => {
    if (!linking) return onClose();
    setWay(way, { acc: id });
    setLinking(false);
    back();
  };
  if (kind) return <Form key={app || kind} kind={kind} app={app} onAdded={added} onClose={onClose} onBack={back} />;
  const has = state.money.accounts.map((a) => a.kind);
  const pick = (a) => {
    if (a.linked) {
      setWay(a.key, {});
      setWayOpen(a.key);
      return;
    }
    setApp(a.key);
    setKind(a.kind);
  };
  const appRow = (a) => ({ key: a.key, icon: a.linked ? 'swap-horizontal' : kindInfo(a.kind).icon, color: a.color, label: a.name, sub: a.sub, onPress: () => pick(a) });
  // What moves money can't be what it is linked to, and neither can shares or coins.
  const fits = (a) => (a.linked ? !linking && !state.money.ways.some((w) => w.app === a.key) : !linking || a.kind !== 'broker');
  const kindRow = (k) => ({ key: k.key, icon: k.icon, color: k.color, label: k.label, sub: k.sub, onPress: () => setKind(k.key) });
  const kinds = ACCOUNT_KINDS.filter((k) => (k.auto ? !linking && !has.includes(k.key) : !linking || ['bank', 'card', 'savings', 'cash'].includes(k.key)));
  return (
    <Frame title={linking ? `Behind ${appInfo(way).name}` : 'Add an account'} onClose={onClose} onBack={linking ? () => setLinking(false) : undefined}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={local.countries} contentContainerStyle={local.countriesIn}>
        {COUNTRIES.map((c) => (
          <Chip key={c.key} role="radio" on={c.key === country} label={`${c.flag} ${c.label}`} a11y={c.label} onPress={() => setCountry(c.key)} />
        ))}
      </ScrollView>
      <LinkList items={COUNTRIES.find((c) => c.key === country).apps.filter(fits).map(appRow)} />
      <Text style={local.group}>In every country</Text>
      <LinkList items={[...kinds.filter((k) => k.auto).map(kindRow), ...EVERYWHERE.filter(fits).map(appRow)]} />
      <Text style={local.group}>Any other</Text>
      <LinkList items={kinds.filter((k) => !k.auto).map(kindRow)} />
    </Frame>
  );
}

/** An account you keep by hand. Once it has days behind it they come first, as in the ones that update themselves. */
function ByHand({ account, onClose }) {
  const today = dayKey(useNow());
  const lived = Object.keys(account.past || {}).some((d) => d < today);
  const [editing, setEditing] = useState(!lived);
  if (editing) return <Form account={account} kind={account.kind} app={account.app} onClose={onClose} onBack={lived ? () => setEditing(false) : undefined} />;
  return (
    <Frame title={account.name} onClose={onClose}>
      <AccountChart account={account} today={today} edge={20} />
      {account.at ? <Text style={[styles.sub, { fontSize: 14, marginTop: 12 }]}>{updatedText(account.at, today)}</Text> : null}
      <Button label="Update" onPress={() => setEditing(true)} style={{ marginTop: 16 }} />
      <Remove account={account} onClose={onClose} />
    </Frame>
  );
}

function Remove({ account, onClose }) {
  const { deleteAccount } = useStore();
  const ask = () =>
    askDelete('Remove this account?', `"${account.name}" leaves your wallet and its total.`, 'Remove', () => {
      deleteAccount(account.id);
      onClose();
    });
  return <Button label="Remove this account" outline color={colors.danger} onPress={ask} style={{ marginTop: 10 }} />;
}

/** A name and what it has now. With `onBack`, saving goes back to where you came from. `onAdded`: hears the id of a new one. */
function Form({ account, kind, app, onAdded, onClose, onBack }) {
  const { addAccount, updateAccount } = useStore();
  const info = kindInfo(kind);
  const [name, setName] = useState(account?.name ?? appInfo(app)?.name ?? (kind === 'cash' || kind === 'savings' ? info.label : kind === 'crypto' ? 'Crypto' : ''));
  const [value, setValue] = useState(account ? String(Math.abs(account.value)) : '');
  // Below zero is fine, an overdraft counts too, but the number pad has no minus.
  const [owed, setOwed] = useState(account?.value < 0);
  const typed = parseEuros(value, -10000000, 100000000);
  const v = owed && typed > 0 ? -typed : typed;
  const ready = v != null;

  const save = () => {
    if (!ready) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const next = { name: name.trim().slice(0, 30) || info.label, value: v };
    if (account) {
      updateAccount(account.id, next);
      (onBack ?? onClose)();
    } else onAdded(addAccount({ ...next, kind, app }));
  };

  return (
    <Frame title={account ? account.name : appInfo(app)?.name ?? info.label} onClose={onClose} onBack={onBack}>
      <Card>
        <Text style={styles.label}>What it has now (€)</Text>
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder="e.g. 250"
          placeholderTextColor={colors.muted}
          keyboardType="decimal-pad"
          inputAccessoryViewID={KEYBOARD_DONE}
          autoFocus
          selectTextOnFocus
          accessibilityLabel="What it has now, in euros"
          style={[ui.input, styles.value]}
        />
        {kind === 'bank' || kind === 'card' ? (
          <View style={ui.chips}>
            <Chip role="radio" on={!owed} label="I have it" onPress={() => setOwed(false)} />
            <Chip role="radio" on={owed} label="I owe it" onPress={() => setOwed(true)} />
          </View>
        ) : null}
        <Text style={[styles.label, { marginTop: 16 }]}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={kind === 'card' ? 'e.g. Revolut' : kind === 'broker' ? 'e.g. DEGIRO' : `${info.label} (optional)`}
          placeholderTextColor={colors.muted}
          maxLength={30}
          returnKeyType="done"
          accessibilityLabel="Account name"
          style={ui.input}
        />
      </Card>
      <Button label={account ? 'Update' : 'Add it'} onPress={save} disabled={!ready} />
      {account && !onBack ? <Remove account={account} onClose={onClose} /> : null}
    </Frame>
  );
}

const local = StyleSheet.create({
  // Out to the edges, so a country is cut by the screen and not by nothing.
  countries: { marginHorizontal: -20, marginBottom: 14, flexGrow: 0 },
  countriesIn: { gap: 8, paddingHorizontal: 20 },
  group: { color: colors.muted, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 4 },
});
