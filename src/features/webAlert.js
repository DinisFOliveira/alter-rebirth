import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { accentStyles, colors, MIN_TAP, radius } from './theme';

/**
 * In the browser Alert.alert does nothing, so every question in the app (start a workout, finish,
 * menus) would be a dead button there. On the web it opens this app-drawn dialog instead (the
 * browser's own confirm() can be blocked, as in Claude's preview pane). Mounted once in app/_layout.
 * On the iPhone the real Alert is untouched and this renders nothing.
 */
const web = Platform.OS === 'web';
let show = null; // set while the host is mounted

if (web) {
  Alert.alert = (title, message, buttons) => {
    const list = buttons?.length ? buttons : [{ text: 'OK' }];
    if (show) show({ title, message, buttons: list });
    else if (typeof window !== 'undefined') window.alert(message ? `${title}\n\n${message}` : title);
  };
}

export function WebAlertHost() {
  const [alert, setAlert] = useState(null);
  useEffect(() => {
    if (!web) return undefined;
    show = setAlert;
    return () => {
      show = null;
    };
  }, []);
  if (!web || !alert) return null;

  const cancel = alert.buttons.find((b) => b.style === 'cancel');
  // Cancel last, like the iPhone's action sheets.
  const ordered = [...alert.buttons.filter((b) => b !== cancel), ...(cancel ? [cancel] : [])];
  const press = (b) => {
    setAlert(null);
    b?.onPress?.();
  };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => press(cancel)}>
      <Pressable style={styles.backdrop} onPress={() => press(cancel)} accessibilityLabel="Close">
        <Pressable style={styles.box} onPress={() => {}} accessibilityViewIsModal>
          <Text style={styles.title}>{alert.title}</Text>
          {alert.message ? <Text style={styles.message}>{alert.message}</Text> : null}
          <View style={styles.buttons}>
            {ordered.map((b, i) => (
              <Pressable
                key={`${b.text}-${i}`}
                onPress={() => press(b)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}
              >
                <Text
                  style={[
                    styles.buttonText,
                    b.style === 'destructive' && { color: colors.danger },
                    b.style === 'cancel' && { color: colors.muted, fontWeight: '600' },
                  ]}
                >
                  {b.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = accentStyles(() => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 32 },
  box: { width: '100%', maxWidth: 320, backgroundColor: colors.cardAlt, borderRadius: radius, borderWidth: 1, borderColor: colors.borderHi, overflow: 'hidden' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center', paddingTop: 18, paddingHorizontal: 18 },
  message: { color: colors.muted, fontSize: 14, lineHeight: 19, textAlign: 'center', paddingTop: 6, paddingHorizontal: 18 },
  buttons: { marginTop: 16 },
  button: { minHeight: MIN_TAP, alignItems: 'center', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  buttonText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
}));
