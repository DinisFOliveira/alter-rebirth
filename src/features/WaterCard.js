import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Button, Card, IconButton, PageSheet, showActions } from './components';
import { connectHealth, healthAvailable, useHealth } from './health';
import { useNow } from './now';
import { HAS_SHORTCUTS } from './phone';
import { SheetScroll, SheetTitle } from './sheets';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP, numBold, pixelBold, radius } from './theme';
import { BOTTLE, GLASS, litres, showsWater, waterElsewhere, waterOn, waterTarget } from './water';

const OTHERS = [150, 330, 750, 1000];
const WAVE = 5; // how far the surface goes up and down
const GALLERY = 'shortcuts://gallery/search?query=log%20water';

/**
 * Today's water: the card fills up as you drink, one tap for a glass or a bottle. It only shows to people who
 * have a water habit or log water somewhere (see showsWater), so nobody else has to see it.
 */
export default function WaterCard() {
  const { state, addWater, setPref } = useStore();
  const { counts, last } = useHealth();
  const today = dayKey(useNow());
  const [taps, setTaps] = useState([]); // what was added here, newest last: { day, ml }, for Undo
  const [help, setHelp] = useState(false);
  if (!showsWater(state, today, last.water?.at)) return null;

  const had = waterOn(state, today, counts);
  const goal = waterTarget(state);
  const undo = taps.length && taps[taps.length - 1].day === today ? taps[taps.length - 1] : null;
  const add = (ml) => {
    const there = had < goal && had + ml >= goal;
    if (there) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    addWater(today, ml, waterElsewhere(counts, today));
  };
  const drink = (ml) => {
    setTaps((list) => [...list, { day: today, ml }]);
    add(ml);
  };
  const other = () => showActions('How much water?', OTHERS.map((ml) => ({ label: litres(ml), onPress: () => drink(ml) })));

  // It has done its job once the first water arrives from Health.
  const offers = HAS_SHORTCUTS && healthAvailable() && !last.water && !state.prefs?.waterHelpOff;
  return (
    <Card style={styles.card}>
      <Level part={had / goal} />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.now} numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`${litres(had)} of water, of ${litres(goal)}`}>
            {litres(had)}
          </Text>
          <View style={styles.under}>
            <Text style={styles.goal}>{had >= goal ? '💧 Goal reached' : `💧 of ${litres(goal)}`}</Text>
            {undo ? (
              <Pressable
                onPress={() => {
                  setTaps((list) => list.slice(0, -1));
                  add(-undo.ml);
                }}
                hitSlop={{ top: 14, bottom: 14, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Undo ${litres(undo.ml)}`}
              >
                <Text style={styles.link}>Undo</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        {[GLASS, BOTTLE].map((ml) => (
          <Pressable key={ml} onPress={() => drink(ml)} accessibilityRole="button" accessibilityLabel={`Add ${ml} ml of water`} style={({ pressed }) => [styles.add, pressed && { opacity: 0.6 }]}>
            <Text style={styles.addText}>+{ml}</Text>
            <Text style={styles.unit}>ml</Text>
          </Pressable>
        ))}
        <IconButton icon="ellipsis-horizontal" label="Another amount of water" onPress={other} color={colors.text} />
      </View>
      {offers ? (
        <View style={styles.offer}>
          <Pressable onPress={() => setHelp(true)} accessibilityRole="button" style={styles.offerText}>
            <Text style={styles.link}>Log it from the Home Screen</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.accentText} />
          </Pressable>
          <IconButton icon="close" size={16} label="Don't show this again" onPress={() => setPref('waterHelpOff', true)} />
        </View>
      ) : null}
      <PageSheet visible={help} onClose={() => setHelp(false)} half={0.72}>
        <HelpBody onClose={() => setHelp(false)} />
      </PageSheet>
    </Card>
  );
}

/** The water itself, behind everything: `part` of the card, up to the top. */
function Level({ part }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [level] = useState(() => new Animated.Value(Math.min(1, part)));
  const shown = useRef(part);
  useEffect(() => {
    if (shown.current === part) return;
    shown.current = part;
    const to = Math.min(1, part);
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (still) level.setValue(to);
        else Animated.timing(level, { toValue: to, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
      });
  }, [part, level]);
  const surface = level.interpolate({ inputRange: [0, 1], outputRange: [height, -2 * WAVE] });
  const w = width / 4;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {height && part > 0 ? (
        <Animated.View style={{ transform: [{ translateY: surface }] }}>
          <Svg width={width} height={height + 2 * WAVE}>
            <Path d={`M0 ${WAVE}q${w / 2} ${-2 * WAVE} ${w} 0t${w} 0t${w} 0t${w} 0V${height + 2 * WAVE}H0Z`} fill={colors.blue} fillOpacity={0.26} />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

const STEPS = [
  'Get "Log Water" from the gallery in the Shortcuts app.',
  'Tap Edit. In the list put your own amounts, like 250, 500 and 750, and at the bottom choose ml.',
  'Tap its name at the top and choose Add to Home Screen.',
];

/** Apple's own Log Water shortcut: an icon that asks how much and tells Health, without opening any app. */
function HelpBody({ onClose }) {
  const { on } = useHealth();
  const [failed, setFailed] = useState(null);
  const open = () => Linking.openURL(GALLERY).catch(() => Linking.openURL('shortcuts://').catch(() => {}));
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>Water from the Home Screen</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
      <Text style={styles.lead}>An icon that asks how much and is done: no app opens. It reaches this card through Apple Health.</Text>
      {on ? null : (
        <>
          <Button label="❤️ Connect Apple Health" onPress={() => connectHealth().catch((e) => setFailed(String(e?.message || e)))} style={{ marginTop: 16 }} />
          {failed ? <Text style={styles.failed}>{failed}</Text> : null}
        </>
      )}
      <Card style={{ marginTop: 16 }}>
        {STEPS.map((text, i) => (
          <View key={text} style={[styles.step, i > 0 && { marginTop: 14 }]}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <Text style={styles.stepText}>{text}</Text>
          </View>
        ))}
      </Card>
      <Button label="Open Shortcuts" outline={!on} color={on ? colors.accent : colors.accentText} onPress={open} />
    </SheetScroll>
  );
}

const styles = accentStyles(() => ({
  card: { marginTop: 14, paddingVertical: 12, paddingRight: 8, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  now: { color: colors.text, fontSize: 26, ...numBold },
  under: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 1 },
  goal: { color: colors.text, fontSize: 13, opacity: 0.8 },
  link: { color: colors.accentText, fontSize: 13, fontWeight: '700' },
  add: { minWidth: 58, minHeight: MIN_TAP + 4, paddingHorizontal: 8, borderRadius: radius, backgroundColor: 'rgba(255, 255, 255, 0.1)', alignItems: 'center', justifyContent: 'center' },
  addText: { color: colors.text, fontSize: 16, ...numBold },
  unit: { color: colors.text, fontSize: 11, opacity: 0.8, marginTop: -1 },
  offer: { flexDirection: 'row', alignItems: 'center', marginTop: 4, marginBottom: -8 },
  offerText: { flex: 1, minHeight: MIN_TAP, flexDirection: 'row', alignItems: 'center', gap: 4 },
  body: { padding: 20, paddingBottom: 40 },
  lead: { color: colors.text, fontSize: 16, lineHeight: 23 },
  failed: { color: colors.fire, fontSize: 13, lineHeight: 18, marginTop: 6 },
  step: { flexDirection: 'row', gap: 12 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accentText, fontSize: 15, ...pixelBold },
  stepText: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 22 },
}));
