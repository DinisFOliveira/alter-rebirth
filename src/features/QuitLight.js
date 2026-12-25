import React from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { randomOf, starsPath } from './gardenArt';
import { townPaths } from './quitTown';
import { useSlowClock, wave } from './slowClock';

const STRIPES = ['#E4574F', '#3F8FE0', '#E58A2E', '#20A884', '#9A62E6'];
/** The colour of each quit's stripes: its own, or the next one free, so two on the same page never look alike. */
export function stripesOf(quits) {
  const used = [];
  return Object.fromEntries(
    quits.map(({ id }) => {
      const own = Math.floor(randomOf(`light${id}`)() * STRIPES.length);
      const at = STRIPES.map((_, i) => (own + i) % STRIPES.length).find((i) => !used.includes(i)) ?? own;
      used.push(at);
      return [id, STRIPES[at]];
    })
  );
}

const LAMP = '#FFE7A3';
const WARM = '#FFC868';

/** The sky by what is built: night, then the first glow of dawn after a year, then full sunrise. */
const skyFor = (built) =>
  built >= 11 ? ['#2B2A6B', '#B0567F', '#FFB765'] : built >= 10 ? ['#141845', '#5B3A78', '#F08A5E'] : ['#070A1E', '#141B4A', '#343B85'];

// The tower stands on (0, 0) and goes up to -84; how much of it there is by the number of pieces.
const TOWER = [0, 11, 26, 52, 84];
const FOOT = 15;
const HEAD = 9.5;
const half = (up) => FOOT - ((FOOT - HEAD) * up) / 84;

/** The tower between two heights, tapering. */
const band = (from, to) => `M${-half(from)} ${-from}L${-half(to)} ${-to}H${half(to)}L${half(from)} ${-from}Z`;

/** Everything that stands on the rock, around (0, 0). */
function Lighthouse({ built, color, tag }) {
  const tall = TOWER[Math.min(4, built)];
  const lit = built >= 5;
  return (
    <>
      {/* The rock, with its lit edge. */}
      <Path d="M-64 24Q-58 8 -42 6Q-34 -1 -20 1L22 0Q36 -1 44 7Q60 9 66 24Z" fill="#151A3D" />
      <Path d="M-64 24Q-58 8 -42 6Q-34 -1 -20 1L22 0Q36 -1 44 7Q60 9 66 24" stroke="#6E7CCB" strokeOpacity={0.55} strokeWidth={1.2} fill="none" />
      <Path d="M-48 18l12 -6l8 5M30 16l10 -4l10 7M-8 14l9 -4l10 5" stroke="#3A4487" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {built >= 7 ? (
        <>
          {/* The house, with someone home. */}
          <Path d="M26 2V-14H50V5Z" fill="#D9DCEE" />
          <Path d="M22 -13L38 -26L54 -13Z" fill={color} />
          <Path d="M44 -21V-28h4V-18Z" fill="#8D93B8" />
          <Path d="M46 -31q4 -4 0 -8t1 -8" stroke="#C9CEEA" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" fill="none" />
          <Rect x={30} y={-9} width={6} height={6} rx={0.8} fill={WARM} />
          <Rect x={40} y={-9} width={6} height={6} rx={0.8} fill={WARM} />
        </>
      ) : null}
      {built >= 6 ? (
        <>
          {/* Steps down to a jetty, with a lamp at its end. */}
          <Path d="M-15 1h-5v4h-6v4h-6v4h-6" stroke="#A9B2E0" strokeWidth={1.8} fill="none" strokeLinejoin="round" />
          <Path d="M-36 15H-82M-46 15v10M-60 15v11M-74 15v11" stroke="#8B74A0" strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M-80 15V3" stroke="#8B74A0" strokeWidth={1.6} strokeLinecap="round" />
          <Circle cx={-80} cy={1} r={6} fill={WARM} fillOpacity={0.25} />
          <Circle cx={-80} cy={1} r={2.2} fill={LAMP} />
        </>
      ) : null}
      {tall ? (
        <>
          <Path d={band(0, tall)} fill="#EEF0FA" />
          {/* The stripes in the quit's own colour, as far as the tower goes. */}
          {[13, 45, 77].map((from) => (tall > from ? <Path key={from} d={band(from, Math.min(tall, from + 15))} fill={color} /> : null))}
          <Path d={`M0 0V${-tall}H${half(tall)}L${FOOT} 0Z`} fill="#0B0E2A" fillOpacity={0.22} />
          {built < 4 ? <Path d={`M${-half(tall)} ${-tall}h4v-3h5v3h5v-3h5v3H${half(tall)}`} fill="#C6CBE8" /> : null}
          {built === 1 ? <Path d="M-14 -5.5H14M-6 0v-5.5M4 0v-5.5M-1 -5.5V-11M9 -5.5V-11" stroke="#9AA2CF" strokeWidth={0.9} /> : null}
          {built >= 2 ? <Path d="M-4.5 0V-8a4.5 4.5 0 0 1 9 0V0Z" fill="#3B2B45" /> : null}
          {built >= 2 ? <Circle cx={2.4} cy={-5} r={0.8} fill={WARM} /> : null}
          {built >= 3 ? <Path d="M-2.6 -33v-4.5a2.6 2.6 0 0 1 5.2 0V-33Z" fill={WARM} /> : null}
          {built >= 4 ? <Path d="M-2.4 -64v-4a2.4 2.4 0 0 1 4.8 0V-64Z" fill={WARM} /> : null}
        </>
      ) : null}
      {built >= 4 ? (
        <>
          {/* The balcony, and on it the lamp room. */}
          <Path d="M-14 -84H14V-87.5H-14Z" fill="#2A2F5E" />
          <Path d="M-13 -87.5v-5M-6.5 -87.5v-5M6.5 -87.5v-5M13 -87.5v-5M-13.5 -92.5H13.5" stroke="#7F8AC9" strokeWidth={1} />
        </>
      ) : null}
      {lit ? (
        <>
          <Rect x={-7} y={-102} width={14} height={14.5} fill={LAMP} />
          <Path d="M-7 -102V-87.5M0 -102V-87.5M7 -102V-87.5" stroke="#2A2F5E" strokeWidth={1.2} />
          <Path d="M-9.5 -102Q-8 -112 0 -113.5Q8 -112 9.5 -102Z" fill={color} />
          <Circle cx={0} cy={-115} r={1.8} fill="#EEF0FA" />
        </>
      ) : (
        /* Until the lamp room is there, a small lantern on whatever is built. */
        <G transform={`translate(0 ${-tall - (built >= 4 ? 3.5 : 0)})`}>
          <Circle cx={0} cy={-6} r={17} fill={`url(#${tag}glow)`} />
          <Path d="M-3.4 -1h6.8l-.7 -8h-5.4Z" fill={LAMP} />
          <Path d="M-4.4 0h8.8M-3.2 -9.4h6.4M-2 -10q2 -4.5 4 0" stroke="#C7A15A" strokeWidth={1.5} strokeLinecap="round" fill="none" />
        </G>
      )}
      {built >= 11 ? (
        <>
          <Path d="M0 -116V-132" stroke="#EEF0FA" strokeWidth={1.4} />
          <Path d="M0 -132q6 -3 11 0t10 0v8q-5 3 -10 0t-11 0Z" fill="#FFC845" />
        </>
      ) : null}
    </>
  );
}

/** The tail of a whale, and the rings it leaves. */
const Whale = ({ x, y, s = 1 }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M-3 0C-2 -7 -2 -10 -3 -13C-8 -13 -13 -16 -15 -21C-9 -21 -3 -20 0 -15C3 -20 9 -21 15 -21C13 -16 8 -13 3 -13C2 -10 2 -7 4 0Z" fill="#4A5AA8" />
    <Path d="M0 -15C3 -20 9 -21 15 -21C13 -16 8 -13 3 -13C2 -10 2 -7 4 0H1Z" fill="#6E7FD0" />
    <Path d="M-10 1h20M-16 4h10M4 4h13" stroke="#B9C4FF" strokeOpacity={0.6} strokeWidth={1.4} strokeLinecap="round" />
  </G>
);

const Boat = ({ x, y, s = 1, sail = '#EEF0FA' }) => (
  <G transform={`translate(${x} ${y}) scale(${s})`}>
    <Path d="M-13 0H13L8.5 6H-8.5Z" fill="#5A3F55" />
    <Path d="M0 -1V-22L12 -3Z" fill={sail} />
    <Path d="M-2 -1V-17L-10 -3Z" fill={sail} fillOpacity={0.7} />
    <Circle cx={-9} cy={-3} r={4.5} fill={WARM} fillOpacity={0.3} />
    <Circle cx={-9} cy={-3} r={1.5} fill={LAMP} />
  </G>
);

const ROCK = [0, 1, 2, 3, 4, 5, 6, 7, 8];
/** Rocking from side to side, `deg` degrees each way. */
const tilt = (clock, deg) => clock.interpolate({ inputRange: ROCK.map((i) => i / 8), outputRange: ROCK.map((i) => `${(deg * Math.sin((i / 8) * Math.PI * 4 + 0.8)).toFixed(2)}deg`) });

/**
 * A quit as a lighthouse by the sea. `built` (0 to 11, see PIECES in quitRules.js) says what there is of it: a lantern on
 * a rock at first, a tower that rises, its great light after a month, and more after that.
 *
 * Across the water is a town (quitTown.js) with a window lit for each of the `home` boats that got there. `boat` is how far
 * today's is, from 0 (leaving, on the right) to 1 (home), or null for none. `rough`: it is the hard part of the day; `bright`: it has just been got
 * through, and the whole town is up.
 * `color` is the one of its stripes (stripesOf). `alive` lets the light breathe and the boat rock, on the phone alone.
 */
export default function QuitLight({ built, id, color = STRIPES[0], home = 0, boat = null, rough = false, bright = false, width, height, alive = false }) {
  const clock = useSlowClock(8000, alive);
  if (!(width > 0 && height > 0)) return null;
  const tag = `quit${id}${Math.round(height)}`.replace(/[^\w]/g, '');
  const sky = skyFor(built);
  const sea = height * 0.8;
  const s = height / 200;
  const x = Math.max(width * 0.74, width - 100 * s);
  const foot = sea - 14 * s;
  const lamp = { x, y: foot - 95 * s };
  const dawn = built >= 10;
  const far = width * 1.2;
  const town = townPaths(id, home);
  // Today's boat goes in front of the rock, all the way to the town.
  const sail = { x: width * (0.95 - 0.8 * (boat ?? 0)), y: sea + 19 * s };
  const swell = rough ? 2.4 : 1;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`${tag}sky`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky[0]} />
            <Stop offset="0.55" stopColor={sky[1]} />
            <Stop offset="1" stopColor={sky[2]} />
          </LinearGradient>
          <LinearGradient id={`${tag}sea`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={dawn ? '#7A4A78' : '#1D2560'} />
            <Stop offset="1" stopColor="#0D1130" />
          </LinearGradient>
          <RadialGradient id={`${tag}glow`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={LAMP} stopOpacity={0.75} />
            <Stop offset="0.35" stopColor={WARM} stopOpacity={0.28} />
            <Stop offset="1" stopColor={WARM} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`${tag}north`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4DF0B8" stopOpacity={0} />
            <Stop offset="0.7" stopColor="#4DF0B8" stopOpacity={0.34} />
            <Stop offset="1" stopColor="#7C8CFF" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={sea + 1} fill={`url(#${tag}sky)`} />
        <Path d={starsPath(width, sea * 0.9, 0)} fill="#FFFFFF" fillOpacity={dawn ? 0.2 : 0.4} />
        <Path d={starsPath(width, sea * 0.7, 1)} fill="#FFFFFF" fillOpacity={dawn ? 0.35 : 0.8} />
        {built >= 9 ? (
          <Path
            d={`M0 ${sea * 0.2}Q${width * 0.2} ${sea * 0.02} ${width * 0.42} ${sea * 0.22}T${width} ${sea * 0.1}V${sea * 0.52}Q${width * 0.8} ${sea * 0.78} ${width * 0.5} ${sea * 0.62}T0 ${sea * 0.72}Z`}
            fill={`url(#${tag}north)`}
            fillOpacity={dawn ? 0.55 : 1}
          />
        ) : null}
        {dawn ? (
          <>
            <Circle cx={width * 0.45} cy={sea} r={height * 0.42} fill={`url(#${tag}glow)`} />
            <Circle cx={width * 0.45} cy={sea + (built >= 11 ? -height * 0.05 : height * 0.03)} r={height * 0.1} fill="#FFE3A0" />
          </>
        ) : null}
        <Rect y={sea} width={width} height={height - sea} fill={`url(#${tag}sea)`} />
        <Path
          d={[[0.05, 0.03, 0.12], [0.24, 0.055, 0.18], [0.12, 0.09, 0.1], [0.44, 0.03, 0.09], [0.5, 0.1, 0.14], [0.02, 0.14, 0.13], [0.3, 0.13, 0.08], [0.88, 0.12, 0.08]].map(([a, b, l]) => `M${(a * width).toFixed(1)} ${(sea + b * height).toFixed(1)}h${(l * width).toFixed(1)}`).join('')}
          stroke={dawn ? '#FFD9A0' : '#A9B6FF'}
          strokeOpacity={dawn ? 0.5 : 0.28}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
        {bright ? <Circle cx={62 * s} cy={sea} r={height * 0.5} fill={`url(#${tag}glow)`} /> : null}
        {/* The coast across the water, and its town. */}
        <Path d={`M0 ${sea}V${sea - 7 * s}Q${30 * s} ${sea - 9 * s} ${62 * s} ${sea - 5 * s}T${140 * s} ${sea}Z`} fill={dawn ? '#3A2A5C' : '#141A46'} />
        {home ? (
          <G transform={`translate(0 ${sea}) scale(${s})`}>
            {town.rows.map((r) => (
              <G key={r.key}>
                <Path d={r.houses} fill={(dawn ? ['#543A70', '#614377', '#6B4B7F', '#755387', '#7F5B8F'] : ['#202759', '#262D66', '#2B3371', '#30397B', '#353F85'])[r.key]} stroke={dawn ? '#8C6A9A' : '#3F4992'} strokeWidth={0.5} />
                {r.dark ? <Path d={r.dark} fill="#0D1130" fillOpacity={0.75} /> : null}
                <Path d={r.lit} fill="#FFD98A" />
              </G>
            ))}
            <Circle cx={town.newest[0]} cy={town.newest[1]} r={6.5} fill={`url(#${tag}glow)`} />
          </G>
        ) : null}
        {rough ? (
          /* Rows of steep little waves. */
          <Path
            d={[[-0.02, 0.045, 30], [0.03, 0.095, 28], [-0.04, 0.15, 30]].map(([a, b, n]) => `M${(a * width).toFixed(1)} ${(sea + b * height).toFixed(1)}${`q${6.5 * s} ${6 * s} ${13 * s} 0`.repeat(n)}`).join('')}
            stroke={dawn ? '#FFE3C0' : '#B9C4FF'}
            strokeOpacity={0.55}
            strokeWidth={1.4}
            strokeLinejoin="round"
            fill="none"
          />
        ) : null}
        {built >= 8 ? <Whale x={(122 * s + x - 88 * s) / 2} y={sea + 7 * s} s={s * 0.62} /> : null}
        {built >= 11 ? (
          <>
            <Boat x={width * 0.07} y={sea + 6 * s} s={s * 0.5} sail="#FFD9A0" />
            <Boat x={width * 0.24} y={sea + 9 * s} s={s * 0.55} sail="#F7B5A5" />
          </>
        ) : null}
        {dawn ? (
          <Path
            d={[[0.52, 0.3, 5], [0.58, 0.24, 6], [0.47, 0.22, 4]].map(([a, b, r]) => `M${a * width - r} ${b * height}q${r / 2} ${-r * 0.7} ${r} 0q${r / 2} ${-r * 0.7} ${r} 0`).join('')}
            stroke="#FFFFFF"
            strokeOpacity={0.8}
            strokeWidth={1.4}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
      </Svg>
      {built >= 5 ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: wave(clock, 0.5, 1, 2, 0.12) }]}>
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id={`${tag}left`} gradientUnits="userSpaceOnUse" x1={lamp.x} y1="0" x2={lamp.x - far * 0.55} y2="0">
                <Stop offset="0" stopColor={LAMP} stopOpacity={dawn ? 0.5 : 0.7} />
                <Stop offset="1" stopColor={LAMP} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id={`${tag}right`} gradientUnits="userSpaceOnUse" x1={lamp.x} y1="0" x2={lamp.x + 120 * s} y2="0">
                <Stop offset="0" stopColor={LAMP} stopOpacity={0.6} />
                <Stop offset="1" stopColor={LAMP} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={`M${lamp.x} ${lamp.y - 3 * s}L${lamp.x - far} ${lamp.y + 10 * s}V${lamp.y + 74 * s}L${lamp.x} ${lamp.y + 3 * s}Z`} fill={`url(#${tag}left)`} />
            <Path d={`M${lamp.x} ${lamp.y - 3 * s}L${lamp.x + far} ${lamp.y - 80 * s}V${lamp.y - 10 * s}L${lamp.x} ${lamp.y + 3 * s}Z`} fill={`url(#${tag}right)`} />
            <Circle cx={lamp.x} cy={lamp.y} r={34 * s} fill={`url(#${tag}glow)`} />
          </Svg>
        </Animated.View>
      ) : null}
      <View style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height}>
          <Ellipse cx={x} cy={foot + 25 * s} rx={70 * s} ry={5 * s} fill="#0A0D28" fillOpacity={0.6} />
          <G transform={`translate(${x.toFixed(1)} ${foot.toFixed(1)}) scale(${s.toFixed(3)})`}>
            <Lighthouse built={built} color={color} tag={tag} />
          </G>
        </Svg>
      </View>
      {boat == null ? null : (
        <Animated.View
          style={{
            position: 'absolute',
            left: sail.x - 20 * s,
            top: sail.y - 32 * s,
            transform: [{ translateY: wave(clock, -swell * s, swell * s, 2) }, { rotate: tilt(clock, rough ? 7 : 2.5) }],
          }}
        >
          <Svg width={40 * s} height={44 * s}>
            <Boat x={20 * s} y={32 * s} s={s * 0.95} />
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}
