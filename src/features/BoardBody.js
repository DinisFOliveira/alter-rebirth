import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bodyOf, heldTable, nextMuscle, planFor, sharedLifts, standing } from './board';
import { Card } from './components';
import { Chip } from './moneyUi';
import { BodyMap } from './MuscleMap';
import { raceOf } from './race';
import RaceChart, { Badge } from './RaceChart';
import { useStill } from './slowClock';
import { labelOf, PLACES } from './strongest';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';

const SCAN_MS = 1100;
/** This close behind, someone can take a muscle in a workout or two. */
const CLOSE = 0.05;

/** A dark body that gets its colours from the feet up, once. */
function Scan({ dark, children }) {
  const [height, setHeight] = useState(0);
  const [clock] = useState(() => new Animated.Value(0));
  const still = useStill();
  useEffect(() => {
    if (still == null || !height) return undefined;
    if (still) {
      clock.setValue(1);
      return undefined;
    }
    const run = Animated.timing(clock, { toValue: 1, duration: SCAN_MS, delay: 150, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [clock, still, height]);
  const go = (from, to) => clock.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  return (
    <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <View pointerEvents="none">{dark}</View>
      {height ? (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden', transform: [{ translateY: go(height, 0) }] }]}>
            <Animated.View style={{ transform: [{ translateY: go(-height, 0) }] }}>{children}</Animated.View>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.beam, { opacity: clock.interpolate({ inputRange: [0, 0.05, 0.9, 1], outputRange: [0, 0.9, 0.9, 0] }), transform: [{ translateY: go(height, 0) }] }]} />
        </>
      ) : null}
    </View>
  );
}

/** Whose every muscle is, on one body, and how to take the one you tap. `table` draws rows of people. */
export default function BoardBody({ board, look, today, table }) {
  const body = bodyOf(board);
  const [tapped, setTapped] = useState(null);
  const [one, setOne] = useState(null); // a lift you both do, instead of the whole muscle
  const [list, setList] = useState(false);
  const muscle = tapped || nextMuscle(body);
  const held = heldTable(board, body);
  const mine = held.find((r) => r.me)?.score || 0;
  const rows = body[muscle];
  const { place, text } = standing(rows, 'body');
  const plan = planFor(rows, muscle);
  const shared = sharedLifts(board, muscle).slice(0, 4);
  const lift = shared.includes(one) ? one : null;
  const race = raceOf(board, lift ? 'lifts' : 'body', lift || muscle, today);
  const unit = race.rows[0]?.value.endsWith('kg') ? ' kg' : '';
  /** The colour of whoever is close behind the one who has it. */
  const ringOf = ([first, ...rest]) => {
    const near = rest.find((r) => r.score < first.score);
    return near && first.score - near.score <= first.score * CLOSE ? look[near.id].color : null;
  };
  const loads = Object.fromEntries(PLACES.filter((m) => body[m].length).map((m) => [m, { state: 'enough', part: 1, color: look[body[m][0].id].color, ring: ringOf(body[m]) }]));
  const pick = (m) => {
    if (!m) return;
    setTapped(m);
    setOne(null);
  };
  const whose = (m) => (body[m][0]?.rank === body[m][1]?.rank ? `${body[m][0].name} and ${body[m][1].name}` : body[m][0]?.name);

  return (
    <>
      <Card>
        <View style={styles.top}>
          <Text style={styles.title}>
            <Text style={styles.big}>{mine}</Text> of {PLACES.length} muscles are yours
          </Text>
        </View>
        <View style={styles.faces} accessible accessibilityLabel={held.map((r) => `${r.name} holds ${r.score}`).join(', ')}>
          {held.map((r) => (
            <View key={r.id} style={styles.face}>
              <Badge look={look[r.id]} size={26} ring="transparent" />
              <Text style={styles.count}>{r.score}</Text>
            </View>
          ))}
        </View>
        <View accessible accessibilityRole="image" accessibilityLabel={PLACES.map((m) => `${labelOf(m)}: ${whose(m) || 'nobody'}`).join(', ')} style={styles.map}>
          <Scan dark={<BodyMap loads={{}} tag="dark" width={280} complex />}>
            <BodyMap loads={loads} picked={muscle} onPick={pick} tag="friends" width={280} complex outline={colors.accentText} />
          </Scan>
        </View>
        <View style={styles.panel} accessible accessibilityLiveRegion="polite">
          {place ? <Text style={styles.place}>{place}</Text> : null}
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>
              {labelOf(muscle)}
              <Text style={styles.muted}> · {text}</Text>
            </Text>
            {plan ? <Text style={styles.plan}>{plan}</Text> : null}
          </View>
        </View>
        <Pressable onPress={() => setList(!list)} accessibilityRole="button" aria-expanded={list} style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}>
          <Text style={styles.moreText}>All the muscles</Text>
          <Ionicons name={list ? 'chevron-up' : 'chevron-down'} size={16} color={colors.accentText} />
        </Pressable>
        {list ? (
          <View style={styles.grid}>
            {PLACES.map((m) => {
              const first = body[m][0];
              const gap = !first ? 'Free' : first.me ? 'Yours' : body[m].some((r) => r.me) ? standing(body[m], 'body').text.replace(/ behind .*/, '') : 'Not trained';
              return (
                <Pressable key={m} onPress={() => pick(m)} accessibilityRole="button" accessibilityLabel={`${labelOf(m)}, ${whose(m) || 'nobody'}, ${gap}`} accessibilityState={{ selected: m === muscle }} style={({ pressed }) => [styles.cell, pressed && { opacity: 0.6 }]}>
                  {first ? <Badge look={look[first.id]} size={26} ring="transparent" /> : <View style={styles.nobody} />}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cellName, m === muscle && { color: colors.accentText }]} numberOfLines={1}>
                      {labelOf(m)}
                    </Text>
                    <Text style={styles.gap} numberOfLines={1}>
                      {gap}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Card>
      {rows.length ? (
        <Card>
          <Text style={styles.name}>{labelOf(muscle)}</Text>
          {shared.length ? (
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Compare">
              <Chip role="radio" on={!lift} label="Any exercise" onPress={() => setOne(null)} />
              {shared.map((name) => (
                <Chip key={name} role="radio" on={lift === name} label={name} onPress={() => setOne(name)} />
              ))}
            </View>
          ) : null}
          {table(race.rows)}
          {race.lines.length ? (
            <View style={{ marginTop: 18 }}>
              <RaceChart lines={race.lines} look={look} about={`body ${muscle} ${lift}`} unit={unit} ends={['12 weeks ago', 'Now']} picked={null} label={`${lift || labelOf(muscle)}. ${race.rows.map((r) => `${r.rank}. ${r.name}, ${r.value}`).join('. ')}`} />
            </View>
          ) : null}
          <Text style={styles.foot}>{lift ? 'By estimated max of the best set in 12 weeks.' : 'Points: 100 is as strong as someone who benches 100 kg. Every exercise counts by how hard its kilos are, and your best three make the average.'}</Text>
        </Card>
      ) : null}
    </>
  );
}

const styles = accentStyles(() => ({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  big: { color: colors.accentText, fontSize: 26, ...numBold },
  faces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14, marginTop: 8 },
  face: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  count: { color: colors.text, fontSize: 16, ...numBold },
  map: { alignItems: 'center', marginTop: 10 },
  // It keeps its height, so nothing moves under your thumb as you tap from muscle to muscle.
  panel: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, marginTop: 8 },
  place: { color: colors.accentText, fontSize: 30, ...numBold },
  name: { color: colors.text, fontSize: 17, fontWeight: '700' },
  plan: { color: colors.text, fontSize: 15, marginTop: 2, ...num },
  muted: { color: colors.muted, fontSize: 14, fontWeight: '500', ...num },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: MIN_TAP, marginBottom: -10 },
  moreText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  beam: { position: 'absolute', left: 6, right: 6, top: -1, height: 2, borderRadius: 1, backgroundColor: colors.accentText },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  cell: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: MIN_TAP + 4, paddingRight: 6 },
  cellName: { color: colors.text, fontSize: 14, fontWeight: '600' },
  gap: { color: colors.muted, fontSize: 12, ...num },
  nobody: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.borderHi, borderStyle: 'dashed' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  foot: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 12 },
}));
