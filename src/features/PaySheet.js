import React from 'react';
import { Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, PageSheet } from './components';
import { SheetScroll, SheetTitle } from './sheets';
import FromChip from './FromChip';
import { moneyStyles } from './moneyUi';
import { accountForCard, payable } from './payFrom';
import { useStore } from './store';
import { NEW_SHORTCUTS, OPEN_LABEL, openShortcuts } from './shortcutsApp';
import { accentStyles, colors, pixelBold } from './theme';

// What is between stars is written on the button to tap. (\uFE0E: a plain sign, not an emoji.)
const TRY = 'Tap *▶\uFE0E* once. If it asks, choose *Always Allow*. Come back here: the app says when it arrived.';
const STEPS = NEW_SHORTCUTS
  ? [
      'Tap *New shortcut* below. If it asks what it should do, tap *Edit* at the top.',
      'Tap *Automation*, type *wallet* and tap *Wallet*.',
      'In the search at the bottom type *spend*, and tap *Log a spend*.',
      'Tap *Amount*, then *Select Variable*, then the blue *Transaction*. Now tap that *Transaction* and pick *Amount*.',
      'Do the same with *Place*, but pick *Merchant*.',
      'And with *Card*, but pick *Card or Pass*: that is how the app knows the account.',
      'Tap *ⓘ*, open *Privacy* and turn on *Allow Running When Locked*.',
      TRY,
    ]
  : [
      'In Shortcuts, open *Automation* and tap *＋*. Choose *Transaction* (in iOS 26 it is called *Wallet*).',
      'Pick your cards, choose *Run Immediately*, tap *Next* and then *New Blank Automation*.',
      'Search for *Log a spend* and tap it.',
      'Tap *Amount*, choose *Shortcut Input*, tap it again and pick *Amount*.',
      'Do the same with *Place*, but pick *Merchant*.',
      'And with *Card*, but pick *Card or Pass*: that is how the app knows the account.',
      TRY,
    ];

const marked = (text) =>
  text.split('*').map((part, i) =>
    i % 2 ? (
      <Text key={i} style={styles.tap}>
        {part}
      </Text>
    ) : (
      part
    )
  );

/** How to make Apple Pay payments log themselves, with the action "Log a spend" (modules/alter-shortcuts). */
export default function PaySheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <PayBody onClose={onClose} />
    </PageSheet>
  );
}

function PayBody({ onClose }) {
  const { state, setCard } = useStore();
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>Log Apple Pay by itself</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
      <ShortcutSteps
        lead="Tap to pay in a shop and the spend is already here, without opening the app. You set it up once, in about 2 minutes."
        steps={STEPS}
        label="Two blocks: when any card is tapped, and log amount at merchant with card"
        blocks={[
          { icon: 'wallet', tint: '#0A84FF', text: 'When *Any Card* is tapped' },
          { icon: 'flash', tint: '#7B4DFF', text: 'Log *Amount* at *Merchant* with *Card or Pass*' },
        ]}
        note="The app picks the category from the place and remembers the ones you change. Online payments don’t come in, and Apple misses one now and then: the evening review asks when a day has nothing logged."
      />
      {payable(state.money).length ? (
        <Card style={{ marginTop: 18 }}>
          <Text style={styles.cardTitle}>Which account pays</Text>
          <Text style={moneyStyles.small}>The app goes by the name of the card, and asks nothing. Change one payment and that card is remembered. This one is for payments that don’t say the card:</Text>
          <View style={moneyStyles.chips}>
            <FromChip acc={accountForCard(state.money, '')} onPick={(acc) => setCard('', acc)} />
          </View>
        </Card>
      ) : null}
    </SheetScroll>
  );
}

/** How to set up a shortcut: what it is good for, step by step, and how it looks when it is done. Words between stars are on the screen. */
export function ShortcutSteps({ lead, steps, label, blocks, note, openLabel = OPEN_LABEL, onOpen = openShortcuts }) {
  return (
    <>
      <Text style={styles.lead}>{lead}</Text>
      <Card style={{ marginTop: 16 }}>
        {steps.map((text, i) => (
          <View key={i} style={[styles.step, i > 0 && { marginTop: 14 }]}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <Text style={styles.stepText}>{marked(text)}</Text>
          </View>
        ))}
      </Card>
      <Text style={styles.label}>In the end it looks like this</Text>
      <View accessible accessibilityLabel={label}>
        {blocks.map((b, i) => (
          <React.Fragment key={b.icon}>
            {i ? <View style={styles.link} /> : null}
            <Block icon={b.icon} tint={b.tint}>
              {b.text.split('*').map((part, k) => (k % 2 ? <Var key={k}>{part.replace(/ /g, '\u00a0')}</Var> : part))}
            </Block>
          </React.Fragment>
        ))}
      </View>
      {Platform.OS === 'web' ? null : <Button label={openLabel} onPress={onOpen} style={{ marginTop: 18 }} />}
      <Text style={styles.note}>{note}</Text>
    </>
  );
}

/** A block the way Shortcuts draws it, so you can hold yours next to it. */
const Block = ({ icon, tint, children }) => (
  <View style={styles.block}>
    <View style={[styles.blockIcon, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={16} color="#fff" />
    </View>
    <Text style={styles.blockText}>{children}</Text>
  </View>
);

const Var = ({ children }) => <Text style={styles.chip}>{`\u00a0${children}\u00a0`}</Text>;

const styles = accentStyles(() => ({
  body: { padding: 20, paddingBottom: 40 },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  lead: { color: colors.text, fontSize: 16, lineHeight: 23 },
  step: { flexDirection: 'row', gap: 12 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentText, fontSize: 15, ...pixelBold },
  stepText: { flex: 1, color: colors.muted, fontSize: 15, lineHeight: 22 },
  tap: { color: colors.text, fontWeight: '700' },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600', marginTop: 18, marginBottom: 8 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#2C2C2E', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 13 },
  blockIcon: { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  blockText: { flex: 1, color: '#fff', fontSize: 16, lineHeight: 24 },
  chip: { color: '#409CFF', backgroundColor: 'rgba(10,132,255,0.2)' },
  link: { width: 2, height: 10, backgroundColor: '#48484A', marginLeft: 26 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 14 },
}));
