import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bodyOf, heldTable, nextMuscle, planFor, sharedLifts, standing } from './board';
import { Card } from './components';
import { Chip } from './moneyUi';
import { BodyMap } from './MuscleMap';
import { raceOf } from './race';
import RaceChart, { Badge } from './RaceChart';
import { labelOf, PLACES, yardOf } from './strongest';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';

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
  const loads = Object.fromEntries(PLACES.filter((m) => body[m].length).map((m) => [m, { state: 'enough', part: 1, color: look[body[m][0].id].color }]));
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
          <BodyMap loads={loads} picked={muscle} onPick={pick} tag="friends" width={264} outline={colors.accentText} />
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
        {list
          ? PLACES.map((m) => {
              const first = body[m][0];
              return (
                <Pressable key={m} onPress={() => pick(m)} accessibilityRole="button" accessibilityState={{ selected: m === muscle }} style={({ pressed }) => [styles.line, pressed && { opacity: 0.6 }]}>
                  {first ? <Badge look={look[first.id]} size={26} ring="transparent" /> : <View style={styles.nobody} />}
                  <Text style={[styles.lineName, m === muscle && { color: colors.accentText }]} numberOfLines={1}>
                    {labelOf(m)}
                  </Text>
                  <Text style={styles.muted}>{!first ? 'Free' : first.me ? 'Yours' : standing(body[m], 'body').text.replace(/ (behind|ahead of) .*/, ' to go')}</Text>
                </Pressable>
              );
            })
          : null}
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
          <Text style={styles.foot}>{lift ? 'By estimated max of the best set in 12 weeks.' : `In kilos of ${yardOf(muscle).toLowerCase()}. ≈ is another exercise, converted, so it is a guess.`}</Text>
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
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP },
  lineName: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  nobody: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.borderHi, borderStyle: 'dashed' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  foot: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 12 },
}));
