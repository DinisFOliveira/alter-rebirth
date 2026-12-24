import React, { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Button, Card, PageSheet } from './components';
import { SheetScroll, SheetTitle } from './sheets';
import { accentStyles, colors, pixelBold } from './theme';

const LINK = 'alterrebirth://spend?amount=AMOUNT&place=PLACE';
const STEPS = [
  'In Shortcuts, open Automation and tap ＋. Choose Wallet (before iOS 26 it is called Transaction).',
  'Pick your cards, choose Run Immediately, tap Next and then New Blank Automation.',
  'Add the action Open URLs and paste the link from the button below in it.',
  'Swap the word AMOUNT for Shortcut Input › Amount, and PLACE for Shortcut Input › Merchant.',
];

/** How to make Apple Pay payments log themselves (see spendLink.js). */
export default function PaySheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <PayBody onClose={onClose} />
    </PageSheet>
  );
}

function PayBody({ onClose }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const ok = await Clipboard.setStringAsync(LINK).catch(() => false);
    setCopied(ok !== false);
  };
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>Log Apple Pay by itself</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
      <Text style={styles.lead}>Pay with Apple Pay and the app opens with the spend already logged. You set it up once, in about 2 minutes.</Text>
      <Card style={{ marginTop: 16 }}>
        {STEPS.map((text, i) => (
          <View key={i} style={[styles.step, i > 0 && { marginTop: 14 }]}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <Text style={styles.stepText}>{text}</Text>
          </View>
        ))}
      </Card>
      <Button label={copied ? '✓ Link copied' : 'Copy the link'} onPress={copy} />
      {Platform.OS === 'web' ? null : (
        <Button label="Open Shortcuts" outline color={colors.accentText} onPress={() => Linking.openURL('shortcuts://').catch(() => {})} style={{ marginTop: 10 }} />
      )}
      <Text style={styles.note}>
        The app picks the category from the place and remembers the ones you change. Apple misses a payment now and then: the evening review
        asks when a day has nothing logged.
      </Text>
    </SheetScroll>
  );
}

const styles = accentStyles(() => ({
  body: { padding: 20, paddingBottom: 40 },
  lead: { color: colors.text, fontSize: 16, lineHeight: 23 },
  step: { flexDirection: 'row', gap: 12 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentText, fontSize: 15, ...pixelBold },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 14 },
}));
