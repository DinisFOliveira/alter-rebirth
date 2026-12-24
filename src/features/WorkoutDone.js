import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, IconButton } from './components';
import { MUSCLES } from './exercises';
import { dayName } from './moneyUi';
import { BodyMap } from './MuscleMap';
import { fmt } from './planUi';
import { milestoneText, weightText, workoutReport } from './strength';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';

const kg = (n) => `${Math.round(n * 100) / 100}`;
const setText = ({ set, secs }) => `${set.kg > 0 ? `${kg(set.kg)} kg × ` : ''}${set.reps}${secs ? ' s' : set.kg > 0 ? '' : ' reps'}`;
const SHOWN = 5;

/** What a workout beat last time by, as one line: only the good news, or what last time was. */
function against({ kg: now, sets, last }, today) {
  if (!last) return null;
  const when = dayName(last.day, today).replace(/^[TY]/, (c) => c.toLowerCase());
  const more = now > 0 && last.kg > 0 ? Math.round(now - last.kg) : 0;
  if (more > 0) return { up: true, text: `${fmt(more)} kg more than last time, ${when}` };
  if (sets > last.sets) return { up: true, text: `${sets - last.sets} more ${sets - last.sets === 1 ? 'set' : 'sets'} than last time, ${when}` };
  return { up: false, text: `Last time, ${when}: ${last.kg > 0 && now > 0 ? `${fmt(last.kg)} kg` : `${last.sets} sets`}` };
}

function Stat({ value, label }) {
  return (
    <View style={styles.stat} accessible>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

/** The top of a finished workout: how it went, without anything to fill in. `onKeep`: puts today's changes in the program, null when there are none. */
export default function WorkoutDone({ training, weights, day, today, alterName, onMenu, onKeep = null }) {
  const r = workoutReport(training, weights, day);
  if (!r) return null;
  const best = against(r, today);
  // In one workout, half of the week's aim lights a muscle up.
  const loads = Object.fromEntries(
    r.muscles.map(([m, n]) => {
      const part = Math.min(1, n / (MUSCLES[m].target / 2));
      return [m, { part, state: part >= 1 ? 'enough' : 'some' }];
    })
  );
  const shown = r.muscles.slice(0, SHOWN);
  const more = r.muscles.length - shown.length;
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>WORKOUT DONE</Text>
          <Text style={styles.name} numberOfLines={1}>
            {r.name}
          </Text>
        </View>
        <IconButton icon="ellipsis-horizontal" label="Workout options" onPress={onMenu} />
      </View>
      <View style={styles.stats}>
        {r.minutes ? <Stat value={r.minutes} label={r.minutes === 1 ? 'minute' : 'minutes'} /> : null}
        <Stat value={r.sets} label={r.sets === 1 ? 'set' : 'sets'} />
        {r.kg > 0 ? <Stat value={fmt(r.kg)} label="kg moved" /> : r.reps > 0 ? <Stat value={r.reps} label="reps" /> : null}
      </View>
      {best ? <Text style={[styles.against, best.up && { color: colors.accent2 }]}>{best.up ? `↑ ${best.text}` : best.text}</Text> : null}

      {r.milestones.map((m) => (
        <Text key={m.key} style={styles.gold}>
          ⭐ {milestoneText(m)}
        </Text>
      ))}
      {r.passed ? (
        <Text style={styles.gold}>
          {r.passed.emoji} {weightText(r.passed.tonnes * 1000)} in total: {r.passed.name}
        </Text>
      ) : null}
      {r.records.map((x) => (
        <View key={x.name} style={styles.record} accessible accessibilityLabel={`New record: ${x.name}, ${setText(x)}`}>
          <Text style={styles.recordName} numberOfLines={1}>
            🏆 {x.name}
          </Text>
          <Text style={styles.recordSet}>{setText(x)}</Text>
        </View>
      ))}

      {r.muscles.length ? (
        <View style={styles.worked} accessible accessibilityLabel={`What you trained: ${r.muscles.map(([m, n]) => `${MUSCLES[m].label}, ${n} ${n === 1 ? 'set' : 'sets'}`).join('. ')}`}>
          <BodyMap loads={loads} tag="done" width={176} />
          <View style={{ flex: 1, gap: 5 }}>
            {shown.map(([m, n]) => (
              <View key={m} style={styles.muscle}>
                <Text style={styles.muscleName} numberOfLines={2}>
                  {MUSCLES[m].label}
                </Text>
                <Text style={styles.muscleSets}>{n}</Text>
              </View>
            ))}
            {more > 0 ? <Text style={styles.label}>and {more} more</Text> : null}
          </View>
        </View>
      ) : null}
      <Text style={styles.alter}>
        {alterName}: &quot;{r.records.length > 1 ? 'We are getting strong. Now eat and sleep.' : r.records.length ? 'I felt that. Now eat and sleep.' : 'Good work. Now eat, sleep, grow.'}&quot;
      </Text>
      {onKeep ? (
        <Pressable onPress={onKeep} accessibilityRole="button" style={({ pressed }) => [styles.keep, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.keepText}>Do today&apos;s exercises from now on</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  card: { borderColor: colors.accent2 },
  head: { flexDirection: 'row', alignItems: 'center' },
  kicker: { color: colors.accent2, fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  name: { color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 2 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 12 },
  stat: { flex: 1, backgroundColor: colors.cardAlt, borderRadius: 12, paddingVertical: 10, alignItems: 'center', paddingHorizontal: 6 },
  value: { color: colors.text, fontSize: 24, ...numBold },
  label: { color: colors.muted, fontSize: 12, marginTop: 1 },
  against: { color: colors.muted, fontSize: 14, fontWeight: '600', marginTop: 12, ...num },
  gold: { color: colors.gold, fontSize: 14, fontWeight: '700', lineHeight: 20, marginTop: 9 },
  record: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 9 },
  recordName: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  recordSet: { color: colors.muted, fontSize: 14, ...numBold },
  worked: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  muscle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  muscleName: { color: colors.muted, fontSize: 13, flexShrink: 1 },
  muscleSets: { color: colors.text, fontSize: 15, ...numBold },
  alter: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 14 },
  keep: { minHeight: MIN_TAP, justifyContent: 'center', marginTop: 4, marginBottom: -8 },
  keepText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
}));
