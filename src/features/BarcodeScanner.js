import React, { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { cleanCode, validCode } from './barcode';
import { Button, KEYBOARD_DONE } from './components';
import { colors, MIN_TAP } from './theme';

// Food barcodes only: EAN-13 (Portugal and most of Europe), EAN-8 (small packs) and UPC (USA).
const SETTINGS = { barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] };

/**
 * Reads a food barcode with the camera, or lets you type its digits. Calls onCode(digits) once.
 * The camera permission is asked only here, after saying what it is for.
 */
export default function BarcodeScanner({ onCode, onCancel }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  const [torch, setTorch] = useState(false);
  const [paused, setPaused] = useState(false);
  const [camError, setCamError] = useState(false);
  const handled = useRef(false);

  const accept = (raw, type) => {
    if (handled.current) return;
    const code = cleanCode(raw);
    // A misread fails the check digit: keep looking instead of searching for a wrong product.
    const ok = type === 'upc_e' ? code.length >= 6 && code.length <= 8 : validCode(code);
    if (!ok) return;
    handled.current = true;
    setPaused(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onCode(code);
  };

  const submitTyped = () => {
    const code = cleanCode(typed);
    if (!validCode(code)) {
      setWrong(true);
      return;
    }
    onCode(code);
  };

  if (typing || camError) {
    return (
      <View style={styles.panel}>
        <Ionicons name="keypad-outline" size={34} color={colors.accentText} />
        <Text style={styles.title}>Type the barcode</Text>
        <Text style={styles.text}>
          {camError ? 'The camera could not start. ' : ''}The digits under the bars: 13 on most products in Portugal (they start with 560 for Portuguese brands), 8 on small packs.
        </Text>
        <TextInput
          value={typed}
          onChangeText={(v) => {
            setTyped(v);
            setWrong(false);
          }}
          onSubmitEditing={submitTyped}
          keyboardType="number-pad"
          inputAccessoryViewID={KEYBOARD_DONE}
          placeholder="5601234567890"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Barcode digits"
          maxLength={14}
          autoFocus
          style={[styles.input, wrong && { borderColor: colors.danger }]}
        />
        {wrong ? <Text style={styles.wrong}>That number doesn’t check out. Look at the digits again.</Text> : null}
        <Button label="Look it up" disabled={cleanCode(typed).length < 8} onPress={submitTyped} style={styles.wide} />
        {!camError && permission?.granted ? <Button label="Use the camera" outline color={colors.accentText} onPress={() => setTyping(false)} style={styles.wide} /> : null}
        <Button label="Cancel" outline color={colors.muted} onPress={onCancel} style={styles.wide} />
      </View>
    );
  }

  if (!permission) {
    return (
      <View style={styles.panel}>
        <Text style={styles.text}>Starting the camera…</Text>
      </View>
    );
  }

  if (!permission.granted) {
    const blocked = permission.canAskAgain === false;
    return (
      <View style={styles.panel}>
        <Ionicons name="barcode-outline" size={44} color={colors.accentText} />
        <Text style={styles.title}>Scan food barcodes</Text>
        <Text style={styles.text}>
          {blocked
            ? 'Camera access is turned off for this app. Turn it on in Settings to scan, or type the number instead.'
            : 'Point the camera at a barcode to find the product and its nutrition facts. The camera is only used to read the code; nothing is recorded or saved.'}
        </Text>
        {blocked ? (
          <Button label="Open Settings" onPress={() => Linking.openSettings().catch(() => {})} style={styles.wide} />
        ) : (
          <Button label="Allow the camera" onPress={() => requestPermission()} style={styles.wide} />
        )}
        <Button label="Type the number instead" outline color={colors.accentText} onPress={() => setTyping(true)} style={styles.wide} />
        <Button label="Cancel" outline color={colors.muted} onPress={onCancel} style={styles.wide} />
      </View>
    );
  }

  return (
    <View style={styles.camWrap}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={SETTINGS}
        onBarcodeScanned={paused ? undefined : (r) => accept(r.data, r.type)}
        onMountError={() => setCamError(true)}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <Text style={styles.hint} accessibilityLiveRegion="polite">
          Point the camera at the barcode
        </Text>
        <View style={styles.frame} accessible={false} />
        <View style={styles.camButtons}>
          <CamButton icon={torch ? 'flash' : 'flash-outline'} label={torch ? 'Torch off' : 'Torch'} onPress={() => setTorch((t) => !t)} />
          <CamButton icon="keypad-outline" label="Type it" onPress={() => setTyping(true)} />
          <CamButton icon="close" label="Cancel" onPress={onCancel} />
        </View>
      </View>
    </View>
  );
}

function CamButton({ icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.camButton, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={24} color="#FFFFFF" />
      <Text style={styles.camButtonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  text: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 6 },
  input: {
    alignSelf: 'stretch',
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  wrong: { color: colors.danger, fontSize: 13, textAlign: 'center' },
  wide: { alignSelf: 'stretch' },
  camWrap: { flex: 1, backgroundColor: '#000000', overflow: 'hidden' },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 28 },
  hint: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, overflow: 'hidden' },
  frame: { width: 270, height: 150, borderRadius: 18, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)' },
  camButtons: { flexDirection: 'row', gap: 14 },
  camButton: { minWidth: 84, minHeight: MIN_TAP + 16, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12 },
  camButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
