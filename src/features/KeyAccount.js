import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, TextInput } from 'react-native';
import * as Haptics from 'expo-haptics';
import Frame, { accountStyles as styles, Safe, Steps } from './AccountFrame';
import { Button, Card } from './components';
import { askDelete, moneyStyles as ui } from './moneyUi';
import { PHONE } from './phone';
import { useStore } from './store';
import { colors } from './theme';

/**
 * Connect an account that is read with a key (Trading 212, Kraken): how to make one and where to paste it.
 * `guide`: the service's own page about it. `second`: what it calls the second part. `onConnect({ id, secret })`
 * throws what went wrong. `children`: anything else to choose.
 */
export function ConnectKey({ title, steps, guide, second, safe, onConnect, onClose, onBack, children = null }) {
  const [id, setId] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const connect = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConnect({ id, secret });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const field = { autoCapitalize: 'none', autoCorrect: false, spellCheck: false, autoComplete: 'off', textContentType: 'none', placeholderTextColor: colors.muted, style: ui.input };
  return (
    <Frame title={title} onClose={onClose} onBack={busy ? undefined : onBack}>
      <Card>
        <Steps items={steps} />
        <Pressable onPress={() => Linking.openURL(guide).catch(() => {})} accessibilityRole="link" style={ui.editBtn}>
          <Text style={ui.link}>{title}&apos;s own guide ›</Text>
        </Pressable>
      </Card>
      <Card>
        <Text style={styles.label}>API key</Text>
        <TextInput value={id} onChangeText={setId} placeholder="Paste the key" accessibilityLabel="API key" {...field} />
        <Text style={[styles.label, { marginTop: 16 }]}>{second}</Text>
        <TextInput value={secret} onChangeText={setSecret} placeholder={`Paste the ${second.toLowerCase()}`} secureTextEntry accessibilityLabel={`API ${second.toLowerCase()}`} {...field} />
        {children}
      </Card>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label={busy ? 'Connecting…' : 'Connect'} onPress={connect} disabled={busy || !id.trim()} />
      <Safe>{safe}</Safe>
    </Frame>
  );
}

/** Under one of them: update it, connect it again when its key is gone, or disconnect it. `forget` deletes the key. */
export function KeyButtons({ account: a, live, onRefresh, onAgain, forget, onClose }) {
  const { deleteAccount } = useStore();
  // After a new phone or a restored backup the key isn't here; one can also be deleted where it was made.
  const noKey = ['none', 'key', 'scope'].includes(live?.code);
  return (
    <>
      {live?.busy ? <ActivityIndicator color={colors.muted} style={{ height: 50 }} /> : <Button label={noKey ? 'Connect again' : 'Update now'} onPress={noKey ? onAgain : onRefresh} />}
      <Button
        label="Disconnect"
        outline
        color={colors.danger}
        onPress={() =>
          askDelete(`Disconnect ${a.name}?`, `The key is deleted from this ${PHONE} and the account leaves your wallet. Nothing changes in ${a.name}.`, 'Disconnect', () => {
            forget();
            deleteAccount(a.id);
            onClose();
          })
        }
        style={{ marginTop: 10 }}
      />
    </>
  );
}
