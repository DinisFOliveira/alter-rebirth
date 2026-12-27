import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { BODY_H, BODY_PATH, BODY_PLATES, BODY_W, EYES, JOINT_PATH, PART_PLATES, muscleAt } from './bodyMap';
import { Card, ProgressBar } from './components';
import { daysBetween } from './dates';
import { MUSCLES, PARTS } from './exercises';
import { dayName } from './moneyUi';
import { shortDate } from './plan';
import { useSlowClock, wave } from './slowClock';
import { useStore } from './store';
import { aimsOf, daysFor, daysForPart, halfText as half, lastTrained, muscleLoad, partsWeek } from './strength';
import { accentStyles, colors, MIN_TAP, numBold } from './theme';

const EMPTY = '#2C2C42';

/** A colour part of the way (0 to 1) to another. */
const mix = (a, b, t) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;

/** Too much is warm, also at the levels whose own colour is orange or gold. */
const warm = () => (colors.accentText === colors.fire || colors.accentText === colors.gold ? colors.danger : colors.fire);
const colorOf = (state) => (state === 'over' ? warm() : state === 'enough' ? mix(colors.accentText, '#FFFFFF', 0.4) : state === 'some' ? mix(colors.accent, colors.accentText, 0.3) : EMPTY);

const RESTED = 2; // days
const READY = '#8DF5D0';

/** A light that breathes on the muscles that have rested. */
function Ready({ plates }) {
  const clock = useSlowClock(9000);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: wave(clock, 0.35, 1, 3) }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`0 0 ${BODY_W} ${BODY_H}`}>
        {plates.map(({ d }) => (
          <React.Fragment key={d}>
            <Path d={d} fill={READY} fillOpacity={0.1} stroke={READY} strokeOpacity={0.22} strokeWidth={5} strokeLinejoin="round" />
            <Path d={d} fill="none" stroke={READY} strokeOpacity={0.95} strokeWidth={1.3} strokeLinejoin="round" />
          </React.Fragment>
        ))}
      </Svg>
    </Animated.View>
  );
}

/** One side of the body. A plate fills from the bottom up; full it shines, and too much turns it warm. */
function Side({ side, loads, ready, picked, onPick, tag, complex, outline }) {
  const [size, setSize] = useState(null); // only to know where a tap is
  const drawn = complex ? PART_PLATES : BODY_PLATES;
  const plates = drawn[side].map((p, i) => ({ ...p, id: `${tag}${side}${i}`, load: loads[p.muscle] || { state: 'none', part: 0 } }));
  const rested = ready?.length && !picked ? plates.filter((p) => ready.includes(p.muscle)) : [];
  const tap = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const x = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
    const y = e.nativeEvent.locationY ?? e.nativeEvent.offsetY;
    if (size) onPick(muscleAt(side, (x / size.width) * BODY_W, (y / size.height) * BODY_H, drawn));
  };
  return (
    <Pressable onPress={onPick ? tap : undefined} disabled={!onPick} onLayout={(e) => setSize(e.nativeEvent.layout)} style={styles.side}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${BODY_W} ${BODY_H}`} pointerEvents="none">
        <Defs>
          {plates.map(({ id, top, bottom, load }) => {
            if (load.state === 'none') return null;
            const color = load.color || colorOf(load.state);
            const box = { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: top, y2: bottom };
            // Never so little that it looks empty.
            const level = 1 - Math.max(0.12, load.part);
            return load.color ? (
              // Light from above, dark underneath: every muscle has a shape.
              <LinearGradient key={id} {...box}>
                <Stop offset={0} stopColor={mix(color, '#FFFFFF', 0.45)} />
                <Stop offset={0.45} stopColor={color} />
                <Stop offset={1} stopColor={mix(color, '#0B0B12', 0.42)} />
              </LinearGradient>
            ) : load.state === 'some' ? (
              <LinearGradient key={id} {...box}>
                <Stop offset={level} stopColor={mix(EMPTY, color, 0.3)} />
                <Stop offset={level} stopColor={color} />
              </LinearGradient>
            ) : (
              <LinearGradient key={id} {...box}>
                <Stop offset={0} stopColor={mix(color, '#FFFFFF', 0.35)} />
                <Stop offset={0.8} stopColor={color} />
              </LinearGradient>
            );
          })}
        </Defs>
        <Path d={BODY_PATH} fill="#3A3A56" stroke="#3A3A56" strokeWidth={2.5} />
        <Path d={BODY_PATH} fill="#1B1B29" />
        <Path d={JOINT_PATH[side]} fill="#232335" />
        {plates.map(({ id, d, muscle, load }) => (
          <Path
            key={id}
            d={d}
            fill={load.state === 'none' ? EMPTY : `url(#${id})`}
            opacity={!outline && picked && picked !== muscle ? 0.35 : 1}
            stroke={picked === muscle ? outline || colors.text : load.ring || 'none'}
            strokeWidth={outline && picked === muscle ? 2.6 : 1.6}
          />
        ))}
        {side === 'front' ? EYES.map(([x, y]) => <Ellipse key={x} cx={x} cy={y} rx={3.4} ry={2.5} fill="#FFFFFF" />) : null}
      </Svg>
      {rested.length ? <Ready plates={rested} /> : null}
    </Pressable>
  );
}

/** The body from the front and the back. `loads`: { muscle: { state, part, color, ring } } (see muscleLoad), color and ring only for ones of its own. `onPick(muscle or null)` is told what you tap. With an `outline` colour the ones you didn't pick don't fade. The ones in `ready` breathe a soft light. */
export function BodyMap({ loads, ready, picked = null, onPick, tag, width, complex = false, outline }) {
  return (
    <View style={[styles.bodies, width && { width }]}>
      <Side side="front" {...{ loads, ready, picked, onPick, tag, complex, outline }} />
      <Side side="back" {...{ loads, ready, picked, onPick, tag, complex, outline }} />
    </View>
  );
}

const LEGEND = [
  ['some', 'On the way'],
  ['enough', 'Done'],
  ['over', 'Too much'],
];
const setsText = (n) => `${half(n)} ${n === 1 ? 'set' : 'sets'}`;
const VIEWS = [
  [false, 'Basic'],
  [true, 'Complex'],
];

/** Train › Workout: this week's hard sets on a body. `week` comes from weekVolume, `next` is the program day that comes next. */
export default function MuscleMap({ training, week, today, next }) {
  const [picked, setPicked] = useState(null);
  const [list, setList] = useState(false);
  const { state, setPref } = useStore();
  const complex = !!state.prefs?.fullMuscles;
  const all = complex ? PARTS : MUSCLES;
  const KEYS = Object.keys(all);
  const full = complex ? partsWeek(training, week.from, today) : null;
  const sets = full ? full.sets : week.sets;
  const aims = aimsOf(training, complex);
  const loads = Object.fromEntries(KEYS.map((m) => [m, muscleLoad(m, sets[m], aims[m])]));
  const isDone = (m) => loads[m].part >= 1;
  // One your program leaves out only counts once you do it anyway.
  const asked = KEYS.filter((m) => aims[m] || isDone(m));
  const done = asked.filter(isDone).length;
  const last = full ? full.last : lastTrained(training, today);
  const none = asked.filter((m) => !sets[m]);
  // Two days without work and still something to do this week: these can take a workout today.
  const ready = asked.filter((m) => !isDone(m) && last[m] && daysBetween(last[m], today) >= RESTED);
  const show = (on) => {
    setPicked(null);
    setPref('fullMuscles', on);
  };

  return (
    <Card>
      <View style={styles.rowBetween}>
        <Text style={styles.title}>Muscles this week</Text>
        <Text style={styles.count} accessibilityLabel={`${done} of ${asked.length} muscles done`}>
          {done}
          <Text style={styles.of}>/{asked.length} done</Text>
        </Text>
      </View>
      <View style={styles.views} accessibilityRole="radiogroup">
        {VIEWS.map(([on, label]) => (
          <Pressable key={label} onPress={() => show(on)} accessibilityRole="radio" aria-checked={complex === on} hitSlop={{ top: 6, bottom: 6 }} style={[styles.view, complex === on && styles.viewOn]}>
            <Text style={[styles.viewText, complex === on && { color: colors.text }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Sets this week. ${KEYS.map((m) => `${all[m].label} ${half(sets[m])}${aims[m] ? ` of ${half(aims[m])}` : ''}`).join(', ')}`}
        style={styles.map}
      >
        <BodyMap loads={loads} ready={ready} picked={picked} onPick={(m) => setPicked(m === picked ? null : m)} tag={complex ? 'full' : 'week'} complex={complex} />
      </View>
      <View style={styles.panel}>
        {picked ? (
          <Picked info={all[picked]} aim={aims[picked]} sets={sets[picked]} load={loads[picked]} last={last[picked]} ready={ready.includes(picked)} days={complex ? daysForPart(training, picked) : daysFor(training, picked)} next={next} today={today} />
        ) : (
          <>
            <View style={styles.legend}>
              {LEGEND.map(([state, label]) => (
                <View key={state} style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: colorOf(state) }]} />
                  <Text style={styles.muted}>{label}</Text>
                </View>
              ))}
              {ready.length ? (
                <View style={styles.legendItem}>
                  <View style={[styles.dot, styles.readyDot]} />
                  <Text style={styles.muted}>Rested</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.muted, styles.center]} numberOfLines={2}>
              {none.length === asked.length
                ? `A new week since Monday ${shortDate(week.from)}. Tap a muscle to see when you last trained it.`
                : none.length > 7
                  ? `${none.length} muscles got nothing yet. Tap one to see its workouts.`
                  : none.length
                  ? `Nothing yet for ${none.map((m) => all[m].label.toLowerCase()).join(', ')}.`
                  : 'Every muscle got something this week.'}
            </Text>
          </>
        )}
      </View>
      <Pressable onPress={() => setList(!list)} accessibilityRole="button" aria-expanded={list} style={({ pressed }) => [styles.more, pressed && { opacity: 0.6 }]}>
        <Text style={styles.moreText}>All the numbers</Text>
        <Ionicons name={list ? 'chevron-up' : 'chevron-down'} size={16} color={colors.accentText} />
      </Pressable>
      {list ? (
        <View style={styles.list}>
          <Text style={styles.muted}>
            Since Monday {shortDate(week.from)}. {complex ? 'A set counts ½ for a muscle that only helps.' : 'The aim is what your program gives in a week. 10 to 20 sets grow a muscle the most.'}
          </Text>
          {KEYS.map((key) => {
            const { label } = all[key];
            const aim = aims[key];
            const n = sets[key];
            const load = loads[key].state;
            return (
              <View key={key} accessible accessibilityLabel={`${label}: ${half(n)}${aim ? ` of ${half(aim)}` : ''} sets${aim ? '' : ', not in your program'}${last[key] ? `, last trained ${dayName(last[key], today)}` : ''}`}>
                <View style={styles.rowBetween}>
                  <Text style={styles.muscle}>{label}</Text>
                  <Text style={[styles.muscleCount, loads[key].part >= 1 && { color: colorOf(load) }]}>
                    {aim ? `${half(n)} / ${half(aim)}` : n ? half(n) : 'Not in your program'}
                    {load === 'over' ? ' · too many' : ''}
                  </Text>
                </View>
                <ProgressBar value={loads[key].part} color={colorOf(load)} height={6} />
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

const HINT = { none: 'Nothing yet this week', enough: 'Done for this week', over: 'More than enough: let it rest' };

/** The muscle you tapped: its sets, when it last worked, and the workouts that train it (★ is next). */
function Picked({ info, aim, sets, load, last, ready, days, next, today }) {
  const { label } = info;
  const when = last ? dayName(last, today) : null;
  return (
    <View accessible accessibilityLiveRegion="polite">
      <View style={styles.rowBetween}>
        <Text style={styles.pickedName} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.pickedSets}>
          {half(sets)}
          <Text style={styles.of}>{aim ? ` of ${setsText(aim)}` : ` ${sets === 1 ? 'set' : 'sets'}`}</Text>
        </Text>
      </View>
      <Text style={styles.muted} numberOfLines={1}>
        {ready ? 'Rested, ready to go · ' : ''}
        {load.state === 'some' ? (aim ? `${half(aim - sets)} more to go` : 'An extra') : HINT[load.state]}
        {when ? ` · last trained ${when === shortDate(last) ? when : when.toLowerCase()}` : ' · never trained yet'}
      </Text>
      <Text style={styles.muted} numberOfLines={1}>
        {days.length ? days.map((d) => `${d.name}${d.id === next ? ' ★' : ''} ${setsText(d.sets)}`).join(' · ') : 'Not in your program'}
      </Text>
    </View>
  );
}

const styles = accentStyles(() => ({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  count: { color: colors.text, fontSize: 22, ...numBold },
  of: { color: colors.muted, fontSize: 14, ...numBold },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  center: { textAlign: 'center' },
  views: { flexDirection: 'row', marginTop: 12, padding: 3, borderRadius: 12, backgroundColor: colors.cardAlt },
  view: { flex: 1, minHeight: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  viewOn: { backgroundColor: colors.borderHi },
  viewText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  map: { marginTop: 8 },
  bodies: { flexDirection: 'row', justifyContent: 'center' },
  side: { flex: 1, maxWidth: 190, aspectRatio: BODY_W / BODY_H },
  // It keeps its height, so nothing moves under your thumb as you tap from muscle to muscle.
  panel: { minHeight: 66, justifyContent: 'center', marginTop: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16, rowGap: 4, marginBottom: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  readyDot: { borderWidth: 1.5, borderColor: READY, backgroundColor: 'rgba(141, 245, 208, 0.18)' },
  pickedName: { color: colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  pickedSets: { color: colors.text, fontSize: 20, ...numBold },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: MIN_TAP, marginBottom: -10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, marginTop: 8 },
  moreText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  list: { gap: 10, marginTop: 10, paddingBottom: 6 },
  muscle: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  muscleCount: { color: colors.muted, fontSize: 13, fontWeight: '700' },
}));
