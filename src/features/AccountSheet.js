import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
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
import { AccountChart } from './WorthChart';

/**
 * Add an account ({}), or see and change one of yours ({ id }). null keeps it closed. `live`: how the last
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
        <NewAccount live={live} onClose={onClose} />
      )}
    </PageSheet>
  );
}

function NewAccount({ live, onClose }) {
  const { state } = useStore();
  const [kind, setKind] = useState(null);
  const back = () => setKind(null);
  if (kind === 't212') return <ConnectT212 onClose={onClose} onBack={back} />;
  if (kind === 'kraken') return <ConnectKraken onClose={onClose} onBack={back} />;
  const tangem = state.money.accounts.find((a) => a.kind === 'tangem');
  if (kind === 'tangem') {
    // Its first coin is in: from here on it's the wallet itself.
    if (tangem) return <CryptoAccount account={tangem} live={live.tangem} onRefresh={live.tangem.refresh} onClose={onClose} />;
    return <AddCoins onDone={() => {}} onClose={onClose} onBack={back} />;
  }
  if (kind) return <Form kind={kind} onClose={onClose} onBack={back} />;
  const has = state.money.accounts.map((a) => a.kind);
  return (
    <Frame title="Add an account" onClose={onClose}>
      <LinkList
        items={ACCOUNT_KINDS.filter((k) => !(k.auto && has.includes(k.key))).map((k) => ({
          key: k.key,
          icon: k.icon,
          color: k.color,
          label: k.label,
          sub: k.sub,
          onPress: () => setKind(k.key),
        }))}
      />
    </Frame>
  );
}

/** An account you keep by hand. Once it has days behind it they come first, as in the ones that update themselves. */
function ByHand({ account, onClose }) {
  const today = dayKey(useNow());
  const lived = Object.keys(account.past || {}).some((d) => d < today);
  const [editing, setEditing] = useState(!lived);
  if (editing) return <Form account={account} kind={account.kind} onClose={onClose} onBack={lived ? () => setEditing(false) : undefined} />;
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

/** A name and what it has now. With `onBack`, saving goes back to where you came from. */
function Form({ account, kind, onClose, onBack }) {
  const { addAccount, updateAccount } = useStore();
  const info = kindInfo(kind);
  const [name, setName] = useState(account?.name ?? (kind === 'cash' || kind === 'savings' ? info.label : kind === 'crypto' ? 'Crypto' : ''));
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
    if (account) updateAccount(account.id, next);
    else addAccount({ ...next, kind });
    (account && onBack ? onBack : onClose)();
  };

  return (
    <Frame title={account ? account.name : info.label} onClose={onClose} onBack={onBack}>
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
