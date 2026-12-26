import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import AlterAvatar from './AlterAvatar';
import AlterFire from './AlterFire';
import HabitIcon from './HabitIcon';
import QuitLight, { stripesOf } from './QuitLight';
import { STATS, stages } from './alter';
import { useStore } from './store';
import { colors } from './theme';
import { Arrive, Letter, PageOf, STARS, lightColor, lightFill, pageStyles as page$ } from './WeekPages';

/** The pages of the year's story, one drawing each. What they say comes from yearStats.js, and WeekStory.js plays them. */

const TINTS = {
  yearDays: ['#141433', '#07070F'],
  yearHabits: ['#0C3A2D', '#0B0F12'],
  yearTrain: ['#45240C', '#0F0B0E'],
  yearSleep: ['#0B1230', '#26356F'],
  yearQuit: ['#0E1740', '#0A0C1E'],
  yearMonth: ['#3B2C08', '#0F0D0C'],
  yearGrow: ['#3A1420', '#0E0A10'],
  end: ['#17172C', '#0B0B12'],
};

export function YearBackdrop({ page, width, height }) {
  const [top, bottom] = TINTS[page.key];
  const id = `year-${page.key}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset={page.key === 'yearSleep' ? 1 : 0.7} stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
      {page.key === 'yearSleep' ? STARS.map((s, i) => <Circle key={i} cx={s.x * width} cy={s.y * height} r={s.r} fill="#FFFFFF" fillOpacity={s.o} />) : null}
    </Svg>
  );
}

/** A day of the year as a light: whole and bright when perfect, a spark for what was done, a dark hole for what is still to come. */
export function DayLight({ x, y, r, light }) {
  const fill = light ? lightFill(light) : 0;
  const color = light ? lightColor(light) : null;
  return (
    <>
      {fill === 1 ? <Circle cx={x} cy={y} r={r * 1.55} fill={color} fillOpacity={0.16} /> : null}
      <Circle cx={x} cy={y} r={fill ? r * Math.max(0.42, fill) : r * 0.3} fill={fill ? color : '#FFFFFF'} fillOpacity={fill === 1 ? 1 : fill ? 0.75 : 0.12} />
    </>
  );
}

/** How wide a column is when they share the screen, up to `most` each. */
const columnOf = (count, width, most) => Math.min(Math.min(width - 40, 420) / count, most);

/** Every day of the year, a column for each month, coming on month after month. */
function Days({ page, width, room, still }) {
  const wide = columnOf(page.columns.length, width, 64);
  const row = Math.min((room - 26) / page.rows, 44);
  const r = Math.min(wide * 0.3, row * 0.4, 12);
  return (
    <View style={styles.row}>
      {page.columns.map((m, i) => (
        <Arrive key={i} at={450 + i * 180} still={still} style={{ width: wide, alignItems: 'center' }}>
          <Svg width={wide} height={row * page.rows}>
            {Array.from({ length: page.rows }, (_, d) => (
              <DayLight key={d} x={wide / 2} y={(d + 0.5) * row} r={r} light={m.days.find((x) => x.row === d)} />
            ))}
          </Svg>
          <Letter on={m.days.length > 0} style={{ marginTop: 6 }}>
            {m.letter}
          </Letter>
        </Arrive>
      ))}
    </View>
  );
}

/** The habits you did the most, as a race that is over. */
function Habits({ page, width, room, still }) {
  const row = Math.min(66, room / page.list.length);
  const top = page.list[0].count;
  const wide = width - 48;
  return (
    <View style={{ width: wide }}>
      {page.list.map(({ habit, count }, i) => (
        <Arrive key={habit.id} at={450 + (page.list.length - 1 - i) * 170} from="left" still={still} style={[styles.habit, { height: row }]}>
          <HabitIcon habit={habit} size={Math.min(38, row * 0.7)} />
          <View style={{ flex: 1 }}>
            <Letter style={styles.habitName}>{habit.name}</Letter>
            <View style={{ width: `${Math.max(6, (100 * count) / top)}%`, height: 9, borderRadius: 5, backgroundColor: (STATS[habit.stat] || STATS.discipline).color }} />
          </View>
          <Letter style={styles.habitCount}>{count}</Letter>
        </Arrive>
      ))}
    </View>
  );
}

/** Workouts in each month (or week). */
function Train({ page, width, room, still }) {
  const tall = Math.min(room - 60, 220);
  const top = Math.max(1, ...page.bars.map((b) => b.value));
  const wide = columnOf(page.bars.length, width, 58);
  return (
    <View style={styles.row}>
      {page.bars.map((b, i) => (
        <View key={i} style={{ width: wide, alignItems: 'center' }}>
          <View style={{ height: tall + 22, justifyContent: 'flex-end', alignItems: 'center' }}>
            {b.value ? (
              <Arrive at={400 + i * 90} still={still} style={{ alignItems: 'center' }}>
                <Letter>{b.value}</Letter>
                <View style={{ width: wide * 0.62, height: Math.max(10, (b.value / top) * tall), borderRadius: 7, backgroundColor: b.value === top ? '#FFC845' : '#FF9F43' }} />
              </Arrive>
            ) : (
              <View style={[styles.nothing, { width: wide * 0.62 }]} />
            )}
          </View>
          <Letter on={b.value > 0} style={{ marginTop: 8 }}>
            {b.letter}
          </Letter>
        </View>
      ))}
    </View>
  );
}

/** The bright part of a moon that is `part` full, around (0, 0). */
export function moonPath(r, part) {
  if (part >= 0.985) return `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`;
  // The edge between light and dark is half an ellipse, which bends the other way past the half moon.
  const bend = Math.abs(1 - 2 * part) * r;
  return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${bend.toFixed(2)} ${r} 0 0 ${part > 0.5 ? 1 : 0} 0 ${-r}Z`;
}

/** A moon for each month (or week), as full as its nights were long. */
function Moons({ page, width, room, still }) {
  const across = page.moons.length > 9 ? 4 : page.moons.length === 4 ? 2 : Math.min(3, page.moons.length);
  const cell = Math.min((width - 60) / across, room / Math.ceil(page.moons.length / across), 112);
  const r = cell * 0.3;
  return (
    <View style={{ width: cell * across + 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
      {page.moons.map((m, i) => (
        <Arrive key={i} at={400 + i * 110} from="pop" still={still} style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={cell} height={r * 2 + 8} viewBox={`${-cell / 2} ${-r - 4} ${cell} ${r * 2 + 8}`}>
            <Circle r={r} fill="#FFFFFF" fillOpacity={m.part == null ? 0.05 : 0.1} />
            {m.part == null ? null : <Path d={moonPath(r, m.part)} fill={m.part >= 0.985 ? '#FFF1C4' : '#C9D6FF'} />}
          </Svg>
          <Letter on={m.part != null}>{m.letter}</Letter>
        </Arrive>
      ))}
    </View>
  );
}

function Quit({ page, width, room, still }) {
  const { state } = useStore();
  const wide = width - 48;
  const tall = Math.min(room, 270);
  return (
    <Arrive at={350} from="pop" ms={700} still={still}>
      <View style={{ width: wide, height: tall, borderRadius: 24, overflow: 'hidden' }}>
        <QuitLight {...page.look} id={`${page.id}year`} color={stripesOf(state.quits)[page.id]} width={wide} height={tall} alive={!still} />
      </View>
    </Arrive>
  );
}

/** The best month, as its own calendar of lights. */
function Month({ page, width, room, still }) {
  const cell = Math.min((width - 60) / 7, room / 6.4, 50);
  const rows = Math.ceil((page.lead + page.count) / 7);
  return (
    <View>
      {Array.from({ length: rows }, (_, w) => (
        <Arrive key={w} at={420 + w * 150} still={still} style={{ flexDirection: 'row' }}>
          {Array.from({ length: 7 }, (_, k) => {
            const date = w * 7 + k - page.lead + 1;
            const light = page.days.find((d) => d.date === date);
            const real = date >= 1 && date <= page.count;
            return (
              <View key={k} style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}>
                {real ? (
                  <>
                    <Svg width={cell} height={cell} style={StyleSheet.absoluteFill}>
                      {/* The date is written on it, so a half-done day is a dim light here, not a small one. */}
                      {light?.kind === 'perfect' ? <DayLight x={cell / 2} y={cell / 2} r={cell * 0.32} light={light} /> : light && lightFill(light) ? <Circle cx={cell / 2} cy={cell / 2} r={cell * 0.32} fill={lightColor(light)} fillOpacity={0.24} /> : null}
                    </Svg>
                    <Letter on={!!light} style={light?.kind === 'perfect' && styles.onLight}>
                      {date}
                    </Letter>
                  </>
                ) : null}
              </View>
            );
          })}
        </Arrive>
      ))}
    </View>
  );
}

/** Your alter on the first day, and what it is now. */
function Grow({ page, width, room, still }) {
  const now = Math.min(width * 0.46, room * 0.6, 230); // the fire needs room around it
  const was = now * 0.46;
  const names = stages();
  const s = names[page.to];
  return (
    <View style={styles.grow}>
      <Arrive at={300} still={still} style={{ alignItems: 'center', opacity: 0.8 }}>
        <AlterAvatar stage={page.from} size={was} mood="calm" animated={false} tag="yearwas" />
        <Letter style={{ marginTop: 8 }}>{names[page.from].name}</Letter>
      </Arrive>
      <Arrive at={750} from="left" still={still} style={{ marginBottom: 30 }}>
        <Ionicons name="arrow-forward" size={26} color="rgba(255, 255, 255, 0.6)" />
      </Arrive>
      <Arrive at={1000} from="pop" ms={800} still={still} style={{ alignItems: 'center' }}>
        <View style={{ width: now, height: now }}>
          <AlterFire size={now} power={1} long={0.7} gold colors={s} tag="yearfire" animated={!still} />
          <AlterAvatar stage={page.to} size={now} mood="fire" animated={!still} tag="yearnow" />
        </View>
        <Letter style={{ marginTop: 8 }}>{s.name}</Letter>
      </Arrive>
    </View>
  );
}

const DRAWINGS = { yearDays: Days, yearHabits: Habits, yearTrain: Train, yearSleep: Moons, yearQuit: Quit, yearMonth: Month, yearGrow: Grow };

/** One page of the year (the last has buttons, see WeekStory.js). */
export default function YearPage(props) {
  // The grid of the whole year takes all the height there is.
  return <PageOf {...props} Drawing={DRAWINGS[props.page.key]} most={props.page.key === 'yearDays' ? 560 : 360} />;
}

export const GLOW_ID = 'yearGlow';
/** The light behind the alter on the picture. */
export const YearGlow = ({ color }) => (
  <RadialGradient id={GLOW_ID} cx="50%" cy="50%" r="50%">
    <Stop offset="0" stopColor={color} stopOpacity={0.6} />
    <Stop offset="1" stopColor={color} stopOpacity={0} />
  </RadialGradient>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignSelf: 'center' },
  habit: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  habitName: { ...page$.title, fontSize: 15, lineHeight: 20, textAlign: 'left', marginBottom: 5 },
  habitCount: { width: 46, fontSize: 17, lineHeight: 22, textAlign: 'right' },
  nothing: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  onLight: { color: colors.bg },
  grow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
});
