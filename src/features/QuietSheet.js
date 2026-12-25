import React, { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { Button } from './components';
import { dayKey } from './dates';
import HabitIcon from './HabitIcon';
import { canRemind, wayOf, wayText, whyQuiet, withQuiet } from './habitReminders';
import { useNow } from './now';
import { coreHabitIds } from './program';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { colors, MIN_TAP } from './theme';

/** Which of your core habits remind you, asked when there are many (see habitReminders.js). Closed without the button, nothing changes. */
export default function QuietSheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      {visible ? <QuietBody onClose={onClose} /> : null}
    </PageSheet>
  );
}

function QuietBody({ onClose }) {
  const { state, setPref } = useStore();
  const today = dayKey(useNow());
  const core = coreHabitIds(state)
    .map((id) => state.habits.find((h) => h.id === id))
    .filter(canRemind);
  const quiet = Object.fromEntries(core.map((h) => [h.id, whyQuiet(state, h, today)]));
  // The first time it starts from what it would do itself; later, from what you chose.
  const [first] = useState(!state.prefs?.quietAsked);
  const [loud, setLoud] = useState(() => core.filter((h) => wayOf(state, h) !== 'off' && !(first && quiet[h.id] && wayOf(state, h) === 'auto')).map((h) => h.id));
  const save = () => {
    setPref('nudges', withQuiet(state, loud));
    setPref('quietAsked', true);
    onClose();
  };
  const count = `${loud.length} ${loud.length === 1 ? 'habit' : 'habits'}`;
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>Which ones remind you?</SheetTitle>} contentStyle={styles.body}>
      <Text style={styles.text}>
        With {core.length} core habits a bad day can bring many notifications. Each one comes only if it is still open after your usual time.
      </Text>
      <View style={styles.card}>
        {core.map((h, i) => {
          const on = loud.includes(h.id);
          const way = wayOf(state, h);
          const note = way !== 'off' && way !== 'auto' ? `At ${wayText(way)}` : quiet[h.id];
          return (
            <View key={h.id} style={[styles.row, i > 0 && styles.line]}>
              <HabitIcon habit={h} size={30} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, !on && { color: colors.muted }]}>{h.name}</Text>
                {note ? <Text style={styles.note}>{note}</Text> : null}
              </View>
              <Switch
                value={on}
                onValueChange={(v) => setLoud(v ? [...loud, h.id] : loud.filter((id) => id !== h.id))}
                trackColor={{ true: colors.accent }}
                accessibilityLabel={`${h.name} reminds me`}
              />
            </View>
          );
        })}
      </View>
      <Button label={loud.length ? `Remind me of ${count}` : 'No reminders of habits'} onPress={save} />
    </SheetScroll>
  );
}

const styles = {
  body: { padding: 20, paddingBottom: 40, gap: 16 },
  text: { color: colors.text, fontSize: 16, lineHeight: 23 },
  card: { borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: MIN_TAP + 12, paddingVertical: 8 },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  name: { color: colors.text, fontSize: 17, fontWeight: '500' },
  note: { color: colors.muted, fontSize: 13, marginTop: 1 },
};
