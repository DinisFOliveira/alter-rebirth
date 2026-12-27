import React, { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import AlterAvatar from './AlterAvatar';
import HabitIcon from './HabitIcon';
import Scenery from './Scenery';
import { STATS, stages } from './alter';
import { MOODS } from './review';
import { accentStyles, colors, num, numBold, pixel, pixelBold } from './theme';

/** The pages of the week's story (WeekStory.js), one drawing each. What they say comes from weekStats.js. */
const native = Platform.OS !== 'web';
const SOFT = Easing.bezier(0.22, 1, 0.36, 1);
const POP = Easing.bezier(0.34, 1.56, 0.64, 1);
const NIGHT = '#8FB8FF';
const GLOW = '#FFD97A';

const FROM = {
  below: (v) => [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }],
  above: (v) => [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-150, 0] }) }],
  left: (v) => [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-110, 0] }) }],
  right: (v) => [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [110, 0] }) }],
  pop: (v) => [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }],
  none: () => [],
};

/** Its children arrive `at` ms after the page: rising, popping, or from a side. With Reduce Motion (`still`) they are just there. */
export function Arrive({ at = 0, from = 'below', ms = 560, still, style, children }) {
  const [v] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) return;
    Animated.timing(v, { toValue: 1, duration: ms, delay: at, easing: from === 'pop' ? POP : from === 'above' ? Easing.bounce : SOFT, useNativeDriver: native }).start();
  }, [v, at, ms, from, still]);
  return (
    <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: FROM[from](v) }]}>
      {children}
    </Animated.View>
  );
}

/** The top and bottom of each page's background. */
const TINTS = {
  train: ['#45240C', '#0F0B0E'],
  sleep: ['#0B1230', '#26356F'],
  money: ['#3B2C08', '#0F0D0C'],
  food: ['#0C3A2D', '#0B0F12'],
  balance: ['#43161F', '#0F0B0E'],
  moment: ['#2B1B47', '#0E0B16'],
  end: ['#17172C', '#0B0B12'],
};
const HABIT_TINTS = { body: ['#451717', '#110B0E'], mind: ['#122E4F', '#0A0D14'], spirit: ['#331C52', '#0E0B16'], discipline: ['#0C3A2D', '#0B0F12'] };

// Small and few, in the same places every night.
export const noise = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
export const STARS = Array.from({ length: 34 }, (_, i) => ({ x: noise(i + 1), y: noise(i + 90) * 0.66, r: i % 6 === 0 ? 1.8 : 1.1, o: 0.2 + noise(i + 200) * 0.55 }));

export function Backdrop({ page, stage, width, height }) {
  if (page.key === 'lights') {
    return (
      <>
        <Scenery streak={page.streak} width={width} height={height} wall={stages()[stage]} tag="week" moonY={0.42} />
        {/* The sky of a long streak is bright, with its sun next to the words. */}
        <View style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="week-shade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#07071A" stopOpacity={0.4} />
                <Stop offset="0.3" stopColor="#07071A" stopOpacity={0.24} />
                <Stop offset="0.55" stopColor="#07071A" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width={width} height={height} fill="url(#week-shade)" />
          </Svg>
        </View>
      </>
    );
  }
  const [top, bottom] = page.key === 'habit' ? (HABIT_TINTS[page.habit.stat] ?? HABIT_TINTS.discipline) : TINTS[page.key];
  const id = `week-${page.key}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset={page.key === 'sleep' ? 1 : 0.7} stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
      {page.key === 'sleep' ? STARS.map((s, i) => <Circle key={i} cx={s.x * width} cy={s.y * height} r={s.r} fill="#FFFFFF" fillOpacity={s.o} />) : null}
    </Svg>
  );
}

/** The big number, what it is, and one sentence about it. */
function Words({ page, still }) {
  return (
    <View style={pageStyles.words}>
      {page.big ? (
        <Arrive at={120} from="pop" still={still}>
          <Text style={pageStyles.big} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
            {page.big}
            {page.of ? <Text style={pageStyles.of}> {page.of}</Text> : null}
          </Text>
        </Arrive>
      ) : null}
      <Arrive at={260} still={still}>
        <Text style={[pageStyles.title, !page.big && pageStyles.titleAlone]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
          {page.title}
        </Text>
      </Arrive>
      <Arrive at={420} still={still}>
        <Text style={pageStyles.text} maxFontSizeMultiplier={1.3}>
          {page.text}
        </Text>
      </Arrive>
    </View>
  );
}

function Facts({ page, at, still }) {
  if (!page.facts?.length) return null;
  return (
    <View style={pageStyles.facts}>
      {page.facts.map((f, i) => (
        <Arrive key={f.text} at={at + i * 160} still={still} style={pageStyles.fact}>
          <Ionicons name={f.icon} size={18} color={colors.text} />
          <Text style={pageStyles.factText} numberOfLines={2} maxFontSizeMultiplier={1.3}>
            {f.text}
          </Text>
        </Arrive>
      ))}
    </View>
  );
}

export const Letter = ({ children, on = true, style }) => (
  <Text style={[pageStyles.letter, !on && { opacity: 0.55 }, style]} maxFontSizeMultiplier={1}>
    {children}
  </Text>
);

// ---------- Seven lights ----------

const LIGHT = 58;
export const lightColor = (l) => (l.kind === 'rest' || l.kind === 'away' ? NIGHT : GLOW);
/** How much of its glass a light fills: whole on a perfect day, and a spark for whatever was done on the others. */
export const lightFill = (l) => (l.kind === 'perfect' ? 1 : l.kind === 'away' || l.kind === 'rest' ? 0.55 : l.kind === 'part' && l.part ? 0.25 + l.part * 0.4 : 0);

function Light({ light, id }) {
  const color = lightColor(light);
  const fill = lightFill(light);
  const c = LIGHT / 2;
  return (
    <Svg width={LIGHT} height={LIGHT}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={fill === 1 ? 0.8 : 0.35} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {fill ? <Circle cx={c} cy={c} r={fill === 1 ? c : c * 0.7} fill={`url(#${id})`} /> : null}
      <Circle cx={c} cy={c} r={10.5} fill="#0B0B1A" fillOpacity={0.55} stroke="#FFFFFF" strokeOpacity={light.kind === 'none' ? 0.25 : 0.4} strokeWidth={1.2} />
      {fill ? <Circle cx={c} cy={c} r={10.5 * fill} fill={color} fillOpacity={fill === 1 ? 1 : 0.8} /> : null}
      {fill === 1 ? <Circle cx={c} cy={c} r={5} fill="#FFFDF0" /> : null}
    </Svg>
  );
}

function Lights({ page, story, width, height, still }) {
  const end = story.pages[story.pages.length - 1];
  const size = Math.min(width * 0.62, height * 0.34, 270);
  const cx = width / 2;
  // Its feet on the hill in front.
  const cy = height * 0.885 - size * 0.34;
  const r = Math.min(width / 2 - 38, size * 0.68);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Arrive at={200} from="none" ms={900} still={still} style={{ position: 'absolute', left: cx - size / 2, top: cy - size / 2 }}>
        <AlterAvatar stage={end.stage} size={size} mood={page.perfect >= 5 ? 'fire' : 'calm'} animated={!still} tag="weeklights" />
      </Arrive>
      {page.lights.map((l, i) => {
        const a = ((188 + (i * 164) / 6) * Math.PI) / 180;
        return (
          <Arrive key={l.day} at={600 + i * 170} from="pop" ms={480} still={still} style={[pageStyles.light, { left: cx + Math.cos(a) * r - LIGHT / 2, top: cy + Math.sin(a) * r - LIGHT / 2 }]}>
            <Light light={l} id={`weeklight${i}`} />
            <Letter on={l.kind !== 'none'} style={pageStyles.lightLetter}>
              {l.letter}
            </Letter>
          </Arrive>
        );
      })}
    </View>
  );
}

// ---------- The habit ----------

function Habit({ page, width, room, still }) {
  const size = Math.min(room, width - 70, 330);
  const color = (STATS[page.habit.stat] || STATS.discipline).color;
  const c = size / 2;
  const r = c - 34;
  const arc = (i) => {
    const at = (deg) => {
      const a = ((deg - 90) * Math.PI) / 180;
      return `${(c + Math.cos(a) * r).toFixed(1)} ${(c + Math.sin(a) * r).toFixed(1)}`;
    };
    const from = (i * 360) / 7 + 7;
    const to = ((i + 1) * 360) / 7 - 7;
    return `M${at(from)} A${r} ${r} 0 0 1 ${at(to)}`;
  };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        {page.done.map((d, i) => (
          <Path key={d.day} d={arc(i)} stroke="#FFFFFF" strokeOpacity={d.out ? 0.05 : 0.12} strokeWidth={16} strokeLinecap="round" fill="none" />
        ))}
      </Svg>
      {page.done.map((d, i) => {
        const a = (((i + 0.5) * 360) / 7 - 90) * (Math.PI / 180);
        return (
          <React.Fragment key={d.day}>
            {d.on ? (
              <Arrive at={500 + i * 130} from="pop" ms={420} still={still} style={StyleSheet.absoluteFill}>
                <Svg width={size} height={size}>
                  <Path d={arc(i)} stroke={color} strokeWidth={16} strokeLinecap="round" fill="none" />
                </Svg>
              </Arrive>
            ) : null}
            <Letter on={d.on} style={{ position: 'absolute', width: 24, left: c + Math.cos(a) * (c - 11) - 12, top: c + Math.sin(a) * (c - 11) - 9 }}>
              {d.letter}
            </Letter>
          </React.Fragment>
        );
      })}
      <Arrive at={300} from="pop" still={still}>
        <HabitIcon habit={page.habit} size={Math.round(size * 0.42)} />
      </Arrive>
    </View>
  );
}

// ---------- Training: a pair of plates for each workout, as big as what it lifted ----------

const PLATES = ['#FF9F43', '#5CA8FF', '#2BD9A6', '#FFC845', '#B57CFF', '#FF7A6B', '#A3A9BC'];

function Barbell({ page, width, room, still }) {
  const { workouts } = page;
  const heavy = (w) => w.volume || w.sets;
  const top = Math.max(...workouts.map(heavy)) || 1;
  const wide = width - 40;
  const thick = Math.min(30, (wide * 0.36) / workouts.length - 5);
  const tall = Math.min(room - 40, 210);
  const LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  // The heaviest ones go on first, next to the hands, like on a real bar.
  const order = [...workouts].sort((a, b) => heavy(b) - heavy(a));
  const side = (from) => (
    <View style={[pageStyles.plates, { flexDirection: from === 'left' ? 'row-reverse' : 'row' }]}>
      <View style={pageStyles.collar} />
      {order.map((w, i) => (
        <Arrive key={w.day} at={450 + i * 220} from={from} ms={620} still={still} style={{ alignItems: 'center', width: thick }}>
          <View style={{ width: thick, height: Math.round(tall * (0.38 + 0.62 * (heavy(w) / top))), borderRadius: Math.min(9, thick / 3), backgroundColor: PLATES[i % PLATES.length] }}>
            <View style={pageStyles.shine} />
          </View>
          <Letter style={pageStyles.plateLetter}>{LETTER[new Date(`${w.day}T12:00:00`).getDay()]}</Letter>
        </Arrive>
      ))}
    </View>
  );
  return (
    <View style={{ width: wide, height: tall + 40, justifyContent: 'center' }}>
      <View style={pageStyles.bar} />
      <View style={pageStyles.barRow}>
        {side('left')}
        <View style={{ flex: 1 }} />
        {side('right')}
      </View>
    </View>
  );
}

// ---------- Sleep: the nights as lines, from the evening on the left to the morning on the right ----------

function Sleep({ page, width, room, still }) {
  const { nights, axis } = page.look;
  const wide = width - 56 - 26;
  const row = Math.min(36, (room - 30) / 7);
  const thick = Math.min(16, row * 0.5);
  const x = (min) => ((min - axis.lo) / (axis.hi - axis.lo)) * wide;
  const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const marks = axis.ticks.filter((t) => x(t.at) > 14 && x(t.at) < wide - 10);
  return (
    <View style={{ width: wide + 26 }}>
      {nights.map((n, i) => (
        <View key={n.day} style={{ height: row, flexDirection: 'row', alignItems: 'center' }}>
          <Letter on={!!n.mins} style={{ width: 26, textAlign: 'left' }}>
            {letters[i]}
          </Letter>
          <View style={{ width: wide, height: thick }}>
            <View style={[pageStyles.nightTrack, { top: thick / 2 - 0.5 }]} />
            {n.mins ? (
              <Arrive at={420 + i * 110} from="left" still={still} style={{ position: 'absolute', left: x(n.from), width: Math.max(thick, x(n.to) - x(n.from)), height: thick }}>
                <View style={{ flex: 1, borderRadius: thick / 2, backgroundColor: n.day === page.steady ? GLOW : NIGHT }} />
              </Arrive>
            ) : null}
          </View>
        </View>
      ))}
      <View style={{ height: 24, marginLeft: 26 }}>
        {marks.map((t) => (
          <Text key={t.at} style={[pageStyles.hour, { left: x(t.at) - 24 }]} maxFontSizeMultiplier={1}>
            {t.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

// ---------- Food and money: a column for each day ----------

function Food({ page, width, room, still }) {
  const tall = Math.min(room - 34, 210);
  const top = Math.max(page.target || 0, ...page.bars.map((b) => b.value)) * 1.06;
  const wide = width - 56;
  return (
    <View style={{ width: wide }}>
      <View style={{ height: tall, flexDirection: 'row', alignItems: 'flex-end' }}>
        {page.bars.map((b, i) => (
          <View key={b.day} style={pageStyles.column}>
            {b.value ? (
              <Arrive at={420 + i * 90} still={still} style={{ width: 28, height: Math.max(10, (b.value / top) * tall) }}>
                <View style={{ flex: 1, borderRadius: 9, backgroundColor: page.hits.includes(b.day) || page.target == null ? colors.accent2 : '#2E6B5A' }} />
              </Arrive>
            ) : (
              <View style={pageStyles.noFood} />
            )}
          </View>
        ))}
        {page.target ? <View style={[pageStyles.target, { bottom: (page.target / top) * tall }]} /> : null}
      </View>
      <View style={pageStyles.letters}>
        {page.bars.map((b) => (
          <Letter key={b.day} on={!!b.value} style={{ flex: 1 }}>
            {b.letter}
          </Letter>
        ))}
      </View>
      {page.target ? <Text style={pageStyles.note}>{page.hits.length ? 'Bright: protein reached. The line is your target.' : 'The line is your target.'}</Text> : null}
    </View>
  );
}

const COINS = 8;

/** What each day left of its share, in coins. */
function Money({ page, width, room, still }) {
  const coin = Math.min(20, (room - 50) / COINS - 3);
  return (
    <View style={{ width: width - 56 }}>
      <View style={{ height: COINS * (coin + 3), flexDirection: 'row', alignItems: 'flex-end' }}>
        {page.coins.map((c, i) => {
          const n = c.value > 0 ? Math.max(1, Math.round(c.value * COINS)) : 0;
          return (
            <View key={c.day} style={pageStyles.column}>
              {/* The first one to fall is the one at the bottom. */}
              {Array.from({ length: n }, (_, k) => (
                <Arrive key={k} at={350 + i * 90 + k * 70} from="above" ms={520} still={still} style={{ marginTop: 3 }}>
                  <View style={[pageStyles.coin, { height: coin, borderRadius: coin / 2, backgroundColor: (i + k) % 3 ? colors.gold : '#E8AE2E' }]} />
                </Arrive>
              )).reverse()}
              {n ? null : <View style={pageStyles.noCoin} />}
            </View>
          );
        })}
      </View>
      <View style={pageStyles.letters}>
        {page.coins.map((c) => (
          <Letter key={c.day} on={c.value > 0} style={{ flex: 1 }}>
            {c.letter}
          </Letter>
        ))}
      </View>
    </View>
  );
}

// ---------- The best day, on an instant photo that develops ----------

function Moment({ page, story, width, height, still }) {
  const end = story.pages[story.pages.length - 1];
  const w = Math.min(width * 0.72, height * 0.36, 300);
  const photo = w - 28;
  return (
    <View style={pageStyles.moment}>
      <Arrive at={0} still={still}>
        <Text style={pageStyles.kicker}>THE BEST DAY</Text>
      </Arrive>
      <Arrive at={150} from="pop" ms={700} still={still}>
        <View style={[pageStyles.frame, { width: w }]}>
          <View style={{ width: photo, height: photo, overflow: 'hidden', borderRadius: 3, backgroundColor: '#0B0B12' }}>
            <Scenery streak={page.streak} width={photo} height={photo} wall={stages()[end.stage]} tag="photo" />
            <View style={pageStyles.inPhoto}>
              <AlterAvatar stage={end.stage} size={photo * 0.84} mood="proud" animated={false} tag="photo" />
            </View>
            <Develop still={still} />
          </View>
          <Text style={pageStyles.caption} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1}>
            {page.name}
          </Text>
          {page.mood ? (
            <Arrive at={1500} from="pop" still={still} style={pageStyles.face}>
              <Text style={{ fontSize: 40 }} maxFontSizeMultiplier={1}>
                {MOODS[page.mood - 1]}
              </Text>
            </Arrive>
          ) : null}
        </View>
      </Arrive>
      <View style={pageStyles.momentWords}>
        <Arrive at={1100} still={still}>
          <Text style={pageStyles.title} maxFontSizeMultiplier={1.3}>
            {page.title}
          </Text>
        </Arrive>
        {page.lines.map((l, i) => (
          <Arrive key={l} at={1300 + i * 180} still={still}>
            <Text style={pageStyles.line} numberOfLines={2} maxFontSizeMultiplier={1.3}>
              {l}
            </Text>
          </Arrive>
        ))}
      </View>
    </View>
  );
}

/** The dark of a photo that isn't ready yet, clearing. */
function Develop({ still }) {
  const [dark] = useState(() => new Animated.Value(still ? 0 : 1));
  useEffect(() => {
    if (!still) Animated.timing(dark, { toValue: 0, duration: 1500, delay: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: native }).start();
  }, [dark, still]);
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#1A1712', opacity: dark }]} />;
}

// ---------- Balance: the areas side by side, the one behind in red ----------

const AREA = { good: colors.accent2, fair: colors.gold, low: colors.danger };

function Balance({ page, width, still }) {
  return (
    <View style={{ width: width - 56, gap: 18 }}>
      {page.areas.map((a, i) => (
        <View key={a.key} style={pageStyles.area}>
          <Ionicons name={a.icon} size={22} color={a.level === 'low' ? AREA.low : 'rgba(255, 255, 255, 0.7)'} />
          <View style={{ flex: 1 }}>
            <Text style={pageStyles.areaName}>{a.label}</Text>
            <View style={pageStyles.areaTrack}>
              <Arrive at={420 + i * 110} from="left" still={still} style={{ width: `${Math.max(5, Math.round(a.part * 100))}%` }}>
                <View style={{ height: 12, borderRadius: 6, backgroundColor: AREA[a.level] }} />
              </Arrive>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

// ---------- A page ----------

const DRAWINGS = { habit: Habit, train: Barbell, sleep: Sleep, food: Food, money: Money, balance: Balance };

/** One page (not the last: that one has buttons, see WeekStory.js). `top` and `bottom` are the room the bars and the edges need. */
export default function WeekPage({ page, story, width, height, top, bottom, still }) {
  if (page.key === 'moment') {
    return (
      <View style={[pageStyles.page, { paddingTop: top, paddingBottom: bottom }]}>
        <Moment page={page} story={story} width={width} height={height} still={still} />
      </View>
    );
  }
  return (
    <PageOf page={page} Drawing={DRAWINGS[page.key]} width={width} height={height} top={top} bottom={bottom} still={still}>
      {page.key === 'lights' ? <Lights page={page} story={story} width={width} height={height} still={still} /> : null}
    </PageOf>
  );
}

/** The words of a page, its drawing (as tall as there is room for, up to `most`) and its facts. `children` lie behind them. */
export function PageOf({ page, Drawing, width, height, top, bottom, still, most = 360, children }) {
  const facts = page.facts?.length ?? 0;
  // What is left for the drawing between the words and the facts.
  const room = Math.max(170, Math.min(most, height - top - bottom - 190 - facts * 52 - 30));
  return (
    <View style={[pageStyles.page, { paddingTop: top, paddingBottom: bottom }]}>
      {children}
      <Words page={page} still={still} />
      {Drawing ? (
        <View style={pageStyles.drawing}>
          <Drawing page={page} width={width} room={room} still={still} />
        </View>
      ) : null}
      <Facts page={page} at={1100} still={still} />
    </View>
  );
}

export const pageStyles = accentStyles(() => ({
  page: { flex: 1, alignItems: 'center' },
  words: { alignItems: 'center', alignSelf: 'stretch', paddingHorizontal: 24 },
  big: { color: '#FFFFFF', fontSize: 76, lineHeight: 88, textAlign: 'center', ...numBold, fontWeight: '800' },
  of: { fontSize: 30, color: 'rgba(255, 255, 255, 0.72)', ...numBold },
  title: { color: '#FFFFFF', fontSize: 24, lineHeight: 30, fontWeight: '800', textAlign: 'center' },
  titleAlone: { fontSize: 34, lineHeight: 42, marginTop: 30 },
  text: { color: 'rgba(255, 255, 255, 0.78)', fontSize: 17, lineHeight: 24, textAlign: 'center', marginTop: 6, ...num },
  drawing: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  facts: { alignSelf: 'stretch', paddingHorizontal: 24, gap: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(255, 255, 255, 0.09)' },
  factText: { flex: 1, color: '#FFFFFF', fontSize: 15, lineHeight: 20, fontWeight: '600', ...num },
  letter: { color: '#FFFFFF', fontSize: 13, lineHeight: 18, fontWeight: '700', textAlign: 'center' },
  light: { position: 'absolute', width: LIGHT, height: LIGHT, alignItems: 'center' },
  lightLetter: { position: 'absolute', top: LIGHT - 14, width: LIGHT },
  bar: { position: 'absolute', left: 0, right: 0, height: 9, borderRadius: 5, backgroundColor: '#8D93A8', top: '50%', marginTop: -14 },
  barRow: { flexDirection: 'row', alignItems: 'center' },
  plates: { alignItems: 'center', gap: 5 },
  collar: { width: 7, height: 34, borderRadius: 3, backgroundColor: '#C3C8D8', marginBottom: 18 },
  plateLetter: { position: 'absolute', bottom: -20, width: 30 },
  shine: { position: 'absolute', left: '22%', top: 8, bottom: 8, width: 3, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  nightTrack: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(255, 255, 255, 0.14)' },
  hour: { position: 'absolute', top: 4, width: 48, textAlign: 'center', color: 'rgba(255, 255, 255, 0.6)', fontSize: 12, ...num },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  letters: { flexDirection: 'row', marginTop: 10 },
  target: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255, 255, 255, 0.6)' },
  noFood: { width: 28, height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  note: { color: 'rgba(255, 255, 255, 0.6)', fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 10 },
  coin: { width: 38, borderWidth: 1.5, borderColor: 'rgba(120, 74, 0, 0.45)' },
  noCoin: { width: 38, height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  area: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  areaName: { color: '#FFFFFF', fontSize: 15, lineHeight: 20, fontWeight: '700', marginBottom: 6 },
  areaTrack: { height: 12, borderRadius: 6, backgroundColor: 'rgba(255, 255, 255, 0.12)', overflow: 'hidden' },
  moment: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'space-evenly' },
  kicker: { color: 'rgba(255, 255, 255, 0.7)', fontSize: 15, letterSpacing: 2, ...pixel },
  frame: { backgroundColor: '#F3EFE6', borderRadius: 6, padding: 14, paddingBottom: 0, transform: [{ rotate: '-3deg' }] },
  inPhoto: { position: 'absolute', left: 0, right: 0, bottom: '-4%', alignItems: 'center' },
  caption: { color: '#2B2733', fontSize: 27, lineHeight: 34, textAlign: 'center', marginVertical: 12, ...pixelBold },
  face: { position: 'absolute', right: -14, top: -20, transform: [{ rotate: '10deg' }] },
  momentWords: { alignSelf: 'stretch', paddingHorizontal: 28, alignItems: 'center', gap: 6 },
  line: { color: 'rgba(255, 255, 255, 0.86)', fontSize: 17, lineHeight: 25, textAlign: 'center' },
}));
