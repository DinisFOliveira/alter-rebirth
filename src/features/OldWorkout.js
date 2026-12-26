import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, PageSheet } from './components';
import { dayTitle } from './dayLine';
import ExerciseHistory from './ExerciseHistory';
import { SheetScroll, SheetTitle } from './sheets';
import { fmtSet } from './planUi';
import { exerciseInfo, workSets } from './training';
import { colors, MIN_TAP, num } from './theme';
import WorkoutDone from './WorkoutDone';

/** A workout from before, as it was on its day: its report, the muscles it trained, and every exercise with its sets (tap one to correct it). `day` null keeps it shut. */
export default function OldWorkout({ day, onClose, ...rest }) {
  const session = day ? rest.training.sessions[day] : null;
  return (
    <PageSheet visible={!!session} onClose={onClose}>
      {session ? <Body key={day} day={day} session={session} onClose={onClose} {...rest} /> : null}
    </PageSheet>
  );
}

function Body({ day, session, training, weights, today, complex, onClose }) {
  const [open, setOpen] = useState(null); // the exercise whose sets you correct
  const done = session.exercises.filter((e) => workSets(e).length);
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>{dayTitle(day)}</SheetTitle>} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
      <WorkoutDone past complex={complex} training={training} weights={weights} day={day} today={today} />
      <Card>
        {done.map((e, i) => (
          <Pressable key={`${e.name}-${i}`} onPress={() => setOpen(e.name)} accessibilityRole="button" accessibilityHint="Corrects its sets" style={({ pressed }) => [styles.row, i > 0 && styles.line, pressed && { opacity: 0.6 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{e.name}</Text>
              <Text style={styles.sets}>
                {workSets(e)
                  .map((s) => fmtSet(s, exerciseInfo(e.name, training, e).secs))
                  .join('  ·  ')}
              </Text>
            </View>
            <Ionicons name="create-outline" size={17} color={colors.muted} />
          </Pressable>
        ))}
      </Card>
      <ExerciseHistory name={open} day={day} training={training} onClose={() => setOpen(null)} />
    </SheetScroll>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP + 6, paddingVertical: 8 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  name: { color: colors.text, fontSize: 16, fontWeight: '600' },
  sets: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 2, ...num },
});
