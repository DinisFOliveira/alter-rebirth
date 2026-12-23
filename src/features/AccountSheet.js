import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Switch, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, KEYBOARD_DONE, KeyboardDoneBar, LinkList, PageSheet } from './components';
import { dayKey } from './dates';
import { parseEuros } from './money';
import { askDelete, Chip, dayName, moneyStyles as ui } from './moneyUi';
import { useNow } from './now';
import { SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { connectT212, forgetT212 } from './t212';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';
import { ACCOUNT_KINDS, amountIn, kindInfo } from './wallet';

const HELP = 'https://helpcentre.trading212.com/hc/en-us/articles/14584770928157-Trading-212-API-key';

/** Add an account ({}), or see and change one of yours ({ id }). null keeps it closed. */
export default function AccountSheet({ open, live, onRefresh, onClose }) {
  const { state } = useStore();
  const account = open?.id ? state.money.accounts.find((a) => a.id === open.id) : null;
  return (
    <PageSheet visible={!!open} onClose={onClose}>
      {!open ? null : account?.kind === 't212' ? (
        <T212Account account={account} live={live} onRefresh={onRefresh} onClose={onClose} />
      ) : account ? (
        <Form account={account} kind={account.kind} onClose={onClose} />
      ) : (
        <NewAccount onClose={onClose} />
      )}
    </PageSheet>
  );
}

function Frame({ title, onClose, onBack, children }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <SheetScroll header={<SheetTitle onClose={onClose} onBack={onBack}>{title}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body} keyboardDismissMode="on-drag">
        {children}
      </SheetScroll>
      <KeyboardDoneBar />
    </View>
  );
}

function NewAccount({ onClose }) {
  const { state } = useStore();
  const [kind, setKind] = useState(null);
  const back = () => setKind(null);
  if (kind === 't212') return <ConnectT212 onClose={onClose} onBack={back} />;
  if (kind) return <Form kind={kind} onClose={onClose} onBack={back} />;
  const has = state.money.accounts.some((a) => a.kind === 't212');
  return (
    <Frame title="Add an account" onClose={onClose}>
      <LinkList
        items={ACCOUNT_KINDS.filter((k) => !(has && k.key === 't212')).map((k) => ({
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

/** An account you keep by hand: a name and what it has now. */
function Form({ account, kind, onClose, onBack }) {
  const { addAccount, updateAccount, deleteAccount } = useStore();
  const info = kindInfo(kind);
  const [name, setName] = useState(account?.name ?? (kind === 'cash' || kind === 'savings' || kind === 'crypto' ? info.label : ''));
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
    onClose();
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
      {account ? (
        <Button
          label="Remove this account"
          outline
          color={colors.danger}
          onPress={() =>
            askDelete('Remove this account?', `"${account.name}" leaves your wallet and its total.`, 'Remove', () => {
              deleteAccount(account.id);
              onClose();
            })
          }
          style={{ marginTop: 10 }}
        />
      ) : null}
    </Frame>
  );
}

const STEPS = [
  'In the Trading 212 app, open the menu ☰, then Settings and API (Beta).',
  'Make a new key. Turn on only “Account data” and “Portfolio”, and leave every order permission off.',
  'Copy the key and the secret here. The secret is only shown once.',
];

function ConnectT212({ onClose, onBack }) {
  const { syncT212 } = useStore();
  const [id, setId] = useState('');
  const [secret, setSecret] = useState('');
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      syncT212(await connectT212({ id, secret, demo }));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const field = { autoCapitalize: 'none', autoCorrect: false, spellCheck: false, autoComplete: 'off', textContentType: 'none', placeholderTextColor: colors.muted, style: ui.input };
  return (
    <Frame title="Trading 212" onClose={onClose} onBack={busy ? undefined : onBack}>
      <Card>
        {STEPS.map((text, i) => (
          <View key={i} style={[styles.step, i > 0 && { marginTop: 12 }]}>
            <Text style={styles.stepNum}>{i + 1}</Text>
            <Text style={styles.stepText}>{text}</Text>
          </View>
        ))}
        <Pressable onPress={() => Linking.openURL(HELP).catch(() => {})} accessibilityRole="link" style={ui.editBtn}>
          <Text style={ui.link}>Trading 212&apos;s own guide ›</Text>
        </Pressable>
      </Card>
      <Card>
        <Text style={styles.label}>API key</Text>
        <TextInput value={id} onChangeText={setId} placeholder="Paste the key" accessibilityLabel="API key" {...field} />
        <Text style={[styles.label, { marginTop: 16 }]}>Secret</Text>
        <TextInput value={secret} onChangeText={setSecret} placeholder="Paste the secret" secureTextEntry accessibilityLabel="API secret" {...field} />
        <View style={styles.demo}>
          <Text style={[styles.label, { flex: 1 }]}>Practice account</Text>
          <Switch value={demo} onValueChange={setDemo} trackColor={{ true: colors.accent }} accessibilityLabel="Practice account" />
        </View>
      </Card>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label={busy ? 'Connecting…' : 'Connect'} onPress={connect} disabled={busy || !id.trim()} />
      <View style={styles.safe}>
        <Ionicons name="lock-closed" size={16} color={colors.accent2} />
        <Text style={styles.safeText}>
          The key stays in this iPhone&apos;s Keychain. It is never in a backup and goes nowhere but Trading 212. The app only reads: it has no way to buy or sell.
        </Text>
      </View>
    </Frame>
  );
}

function T212Account({ account: a, live, onRefresh, onClose }) {
  const { deleteAccount } = useStore();
  const today = dayKey(useNow());
  const [again, setAgain] = useState(false);
  const day = dayKey(new Date(a.at));
  const updated = `${day === today ? 'at' : `${dayName(day, today)},`} ${new Date(a.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
  const share = a.cost > 0 ? (a.result / a.cost) * 100 : null;
  // After a new phone or a restored backup the key isn't here; one can also be deleted in Trading 212.
  const noKey = ['none', 'key', 'scope'].includes(live?.code);
  if (again) return <ConnectT212 onClose={onClose} onBack={() => setAgain(false)} />;
  return (
    <Frame title={a.name} onClose={onClose}>
      <Text style={styles.total}>{amountIn(a, a.value)}</Text>
      {a.result ? (
        <Text style={[styles.result, { color: a.result > 0 ? colors.accent2 : colors.danger }]}>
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
        <Text style={[ui.small, { marginTop: 10 }]}>Updated {updated}. It goes up and down every day: what counts is the long run.</Text>
      </Card>
      {live?.busy ? <ActivityIndicator color={colors.muted} style={{ height: 50 }} /> : <Button label={noKey ? 'Connect again' : 'Update now'} onPress={noKey ? () => setAgain(true) : onRefresh} />}
      <Button
        label="Disconnect"
        outline
        color={colors.danger}
        onPress={() =>
          askDelete('Disconnect Trading 212?', 'The key is deleted from this iPhone and the account leaves your wallet. Nothing changes in Trading 212.', 'Disconnect', () => {
            forgetT212();
            deleteAccount(a.id);
            onClose();
          })
        }
        style={{ marginTop: 10 }}
      />
    </Frame>
  );
}

const styles = accentStyles(() => ({
  body: { padding: 20, paddingBottom: 40 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  value: { fontSize: 26, ...numBold },
  step: { flexDirection: 'row', gap: 10 },
  stepNum: { color: colors.accentText, fontSize: 15, width: 16, lineHeight: 22, ...numBold },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 },
  demo: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP, marginTop: 14 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20, marginBottom: 12, textAlign: 'center' },
  safe: { flexDirection: 'row', gap: 10, marginTop: 16 },
  safeText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 19 },
  total: { color: colors.text, fontSize: 44, textAlign: 'center', ...numBold },
  result: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 2, ...num },
  sub: { color: colors.muted, fontSize: 12, marginTop: 1 },
}));
