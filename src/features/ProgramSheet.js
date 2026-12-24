import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KEYBOARD_DONE, KeyboardDoneBar, PageSheet, showActions } from './components';
import ExercisePicker from './ExercisePicker';
import { MUSCLES } from './exercises';
import { LEVELS, PLACES, PROGRAMS } from './programs';
import { SheetScroll, SheetTitle, useSheetLock } from './sheets';
import { useStore } from './store';
import { activeProgram, exerciseInfo, fromLibrary, newId } from './training';
import { accentStyles, colors, MIN_TAP, numBold, textOn } from './theme';

/**
 * Train → Workout → Change: the programs you can follow. Yours (to follow, edit, copy or delete),
 * a library to pick from by days a week and equipment, and an editor for your own.
 * `start` opens straight on a view: { view: 'edit', id } edits a program of yours.
 */
export default function ProgramSheet({ visible, onClose, start }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <Programs onClose={onClose} start={start} />
    </PageSheet>
  );
}

const DAY_FILTERS = [null, 2, 3, 4, 5, 6];
const PLACE_FILTERS = [null, 'gym', 'dumbbells', 'none'];

const repsLabel = (r) => (r[0] === r[1] ? `${r[0]}` : `${r[0]}–${r[1]}`);
const exLine = (training, e) => {
  const info = exerciseInfo(e.name, training, e);
  return `${e.sets} × ${repsLabel(e.reps || info.reps)}${info.secs ? ' s' : ''}`;
};
const dayWord = (n) => `${n} ${n === 1 ? 'day' : 'days'} a week`;

function Programs({ onClose, start }) {
  const store = useStore();
  const { training } = store.state;
  const followed = activeProgram(training);
  const mine = training.programs || [];
  // The program you follow, even when it's still the library's (nothing picked yet).
  const yours = mine.some((p) => p.id === followed.id) ? mine : [followed, ...mine];

  const editOf = (id) => {
    const p = yours.find((x) => x.id === id);
    return p ? JSON.parse(JSON.stringify(p)) : null;
  };
  const [view, setView] = useState(() => (start?.view === 'edit' ? { name: 'edit', draft: editOf(start.id) || JSON.parse(JSON.stringify(followed)), isNew: false } : { name: 'home' }));
  const [days, setDays] = useState(null);
  const [place, setPlace] = useState(null);

  // ---------- Editor ----------
  if (view.name === 'edit' || view.name === 'pick') {
    return <Editor view={view} setView={setView} training={training} onSave={(p) => {
      store.saveProgram(p, true);
      onClose();
    }} onCancel={() => (start?.view === 'edit' ? onClose() : setView({ name: 'home' }))} />;
  }

  // ---------- Preview of a library program ----------
  if (view.name === 'preview') {
    const lib = PROGRAMS.find((p) => p.key === view.key);
    const p = fromLibrary(view.key);
    const header = (
      <SheetHeader
        left="Back"
        onLeft={() => setView({ name: 'home' })}
        title="Program"
      />
    );
    return (
      <SheetScroll header={header} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
        <Text style={styles.bigTitle}>{lib.name}</Text>
        <Text style={styles.meta}>
          {dayWord(lib.perWeek)} · {LEVELS[lib.level]} · {PLACES[lib.place]}
        </Text>
        <Text style={styles.blurb}>{lib.blurb}</Text>
        {p.days.map((d, i) => (
          <View key={d.id} style={styles.dayCard}>
            <Text style={styles.dayName}>
              {i + 1}. {d.name}
            </Text>
            {d.exercises.map((e) => (
              <View key={e.name} style={styles.exRow}>
                <Text style={styles.exName} numberOfLines={1}>
                  {e.name}
                </Text>
                <Text style={styles.exSets}>{exLine(training, e)}</Text>
              </View>
            ))}
          </View>
        ))}
        <Text style={styles.note}>
          Workouts go in this order, one after the other, on the days you can train. Rest at least a day between hard workouts for the same muscles.
        </Text>
        <Pressable
          onPress={() => {
            store.pickLibraryProgram(view.key);
            onClose();
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.primaryText}>Follow this program</Text>
        </Pressable>
        <Pressable
          onPress={() => setView({ name: 'edit', draft: fromLibrary(view.key), isNew: true })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.secondary, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.secondaryText}>Change it first</Text>
        </Pressable>
      </SheetScroll>
    );
  }

  // ---------- Home ----------
  const library = PROGRAMS.filter((p) => (days == null || p.perWeek === days) && (place == null || p.place === place));
  const header = <SheetTitle onClose={onClose}>Programs</SheetTitle>;
  const programMenu = (p) =>
    showActions(p.name, [
      { label: 'Edit', onPress: () => setView({ name: 'edit', draft: editOf(p.id), isNew: false }) },
      {
        label: 'Make a copy',
        onPress: () => {
          const copy = { ...JSON.parse(JSON.stringify(p)), id: newId(), name: `${p.name} (copy)`.slice(0, 40) };
          // The one the app starts with isn't saved yet: it stays, and stays the one you follow.
          if (!mine.some((x) => x.id === p.id)) store.saveProgram(p, true);
          store.saveProgram(copy);
        },
      },
      ...(mine.some((x) => x.id === p.id)
        ? [
            {
              label: 'Delete',
              destructive: true,
              onPress: () =>
                Alert.alert(`Delete "${p.name}"?`, 'Your logged workouts stay.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => store.deleteProgram(p.id) },
                ]),
            },
          ]
        : []),
    ]);

  return (
    <SheetScroll header={header} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
      <Text style={styles.section}>YOUR PROGRAMS</Text>
      {yours.map((p) => {
        const on = p.id === followed.id;
        return (
          <Pressable
            key={p.id}
            onPress={() => (on ? null : store.saveProgram(p, true))}
            accessibilityRole="radio"
            aria-selected={on}
            accessibilityLabel={`${p.name}, ${dayWord(p.perWeek)}, ${p.days.length} workouts${on ? ', following' : ''}`}
            accessibilityHint={on ? undefined : 'Follow this program'}
            style={[styles.card, on && styles.cardOn]}
          >
            <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.accent2 : colors.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{p.name}</Text>
              <Text style={styles.cardMeta} numberOfLines={2}>
                {dayWord(p.perWeek)} · {p.days.map((d) => d.name).join(', ')}
              </Text>
            </View>
            <Pressable onPress={() => programMenu(p)} accessibilityRole="button" accessibilityLabel={`Options for ${p.name}`} hitSlop={8} style={styles.more}>
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.muted} />
            </Pressable>
          </Pressable>
        );
      })}
      <Pressable
        onPress={() =>
          setView({
            name: 'edit',
            isNew: true,
            draft: { id: newId(), name: 'My program', perWeek: 3, days: [{ id: newId('d'), name: 'Workout A', exercises: [] }] },
          })
        }
        accessibilityRole="button"
        style={({ pressed }) => [styles.createCard, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Ionicons name="add" size={22} color={colors.accentText} />
        <Text style={styles.createText}>Create your own</Text>
      </Pressable>

      <Text style={[styles.section, { marginTop: 26 }]}>LIBRARY</Text>
      <Text style={styles.hint}>Pick one that fits the days you can really train. You can change any exercise after.</Text>
      <View style={styles.filters} accessibilityRole="radiogroup" accessibilityLabel="Days a week">
        {DAY_FILTERS.map((d) => (
          <Chip key={d ?? 'any'} on={days === d} label={d == null ? 'Any days' : `${d} days`} onPress={() => setDays(d)} />
        ))}
      </View>
      <View style={styles.filters} accessibilityRole="radiogroup" accessibilityLabel="Equipment">
        {PLACE_FILTERS.map((p) => (
          <Chip key={p ?? 'any'} on={place === p} label={p == null ? 'Anywhere' : PLACES[p]} onPress={() => setPlace(p)} />
        ))}
      </View>
      {library.length === 0 ? <Text style={styles.hint}>Nothing for that yet: try other filters, or create your own.</Text> : null}
      {library.map((p) => (
        <Pressable
          key={p.key}
          onPress={() => setView({ name: 'preview', key: p.key })}
          accessibilityRole="button"
          accessibilityHint="Shows its workouts"
          style={({ pressed }) => [styles.libCard, { opacity: pressed ? 0.7 : 1 }]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { flex: 1 }]}>{p.name}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </View>
          <Text style={styles.libMeta}>
            {dayWord(p.perWeek)} · {LEVELS[p.level]} · {PLACES[p.place]}
          </Text>
          <Text style={styles.cardMeta}>{p.blurb}</Text>
        </Pressable>
      ))}
    </SheetScroll>
  );
}

function Chip({ on, label, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" aria-selected={on} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: textOn(colors.accent) }]}>{label}</Text>
    </Pressable>
  );
}

function SheetHeader({ left, onLeft, title, right, onRight, rightDisabled }) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onLeft} disabled={!onLeft} style={styles.side} accessibilityRole={onLeft ? 'button' : undefined} hitSlop={12}>
        {left ? <Text style={styles.link}>{left}</Text> : null}
      </Pressable>
      <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      <Pressable
        onPress={rightDisabled ? undefined : onRight}
        disabled={!onRight || rightDisabled}
        style={[styles.side, { alignItems: 'flex-end' }]}
        accessibilityRole={onRight ? 'button' : undefined}
        aria-disabled={rightDisabled}
        hitSlop={12}
      >
        {right ? <Text style={[styles.link, { fontWeight: '700' }, rightDisabled && { color: colors.muted }]}>{right}</Text> : null}
      </Pressable>
    </View>
  );
}

/** A small − n + control. */
function Stepper({ value, min, max, onChange, label }) {
  return (
    <View style={styles.stepper} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ now: value, min, max }}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + 1));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - 1));
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    >
      <Pressable onPress={() => onChange(Math.max(min, value - 1))} hitSlop={6} style={styles.stepBtn} importantForAccessibility="no">
        <Ionicons name="remove" size={18} color={value <= min ? colors.border : colors.text} />
      </Pressable>
      <Text style={styles.stepValue}>{value}</Text>
      <Pressable onPress={() => onChange(Math.min(max, value + 1))} hitSlop={6} style={styles.stepBtn} importantForAccessibility="no">
        <Ionicons name="add" size={18} color={value >= max ? colors.border : colors.text} />
      </Pressable>
    </View>
  );
}

/** A rep count field: it counts as you type (onType), and moves the other end of the range when you leave it. */
function RepField({ value, onType, onCommit, label }) {
  const [text, setText] = useState(null);
  return (
    <TextInput
      value={text ?? String(value)}
      onChangeText={(t) => {
        setText(t);
        const n = parseInt(t, 10);
        if (n > 0 && n <= 300) onType(n);
      }}
      onEndEditing={() => {
        const n = parseInt(text ?? '', 10);
        if (n > 0 && n <= 300) onCommit(n);
        setText(null);
      }}
      keyboardType="number-pad"
      inputAccessoryViewID={KEYBOARD_DONE}
      selectTextOnFocus
      maxLength={3}
      style={styles.repInput}
      accessibilityLabel={label}
    />
  );
}

function Editor({ view, setView, training, onSave, onCancel }) {
  const draft = view.draft;
  const [original] = useState(() => JSON.stringify(draft));
  const changed = JSON.stringify(draft) !== original;
  useSheetLock(changed);
  const cancel = () =>
    !changed
      ? onCancel()
      : Alert.alert('Discard your changes?', 'The program stays as it was.', [
          { text: 'Keep editing', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onCancel },
        ]);
  const setDraft = (fn) => setView((v) => ({ ...v, draft: fn(v.draft) }));
  const setDay = (i, fn) => setDraft((p) => ({ ...p, days: p.days.map((d, j) => (j === i ? fn(d) : d)) }));
  const setEx = (i, k, fn) => setDay(i, (d) => ({ ...d, exercises: d.exercises.map((e, j) => (j === k ? fn(e) : e)) }));
  const move = (list, i, by) => {
    const to = i + by;
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    const [x] = next.splice(i, 1);
    next.splice(to, 0, x);
    return next;
  };

  if (view.name === 'pick') {
    const day = draft.days[view.day];
    const old = view.replace != null ? day.exercises[view.replace] : null;
    return (
      <ExercisePicker
        training={training}
        title={view.replace != null ? 'Swap exercise' : `Add to ${day.name}`}
        exclude={day.exercises.map((e) => e.name)}
        swapFor={old ? { name: old.name, muscle: exerciseInfo(old.name, training, old).muscle } : null}
        onCancel={() => setView((v) => ({ ...v, name: 'edit' }))}
        onPick={(name, muscle) => {
          const info = exerciseInfo(name, training);
          setView((v) => {
            const days = v.draft.days.map((d, j) => {
              if (j !== v.day) return d;
              if (v.replace != null) {
                return {
                  ...d,
                  exercises: d.exercises.map((e, k) => (k === v.replace ? { name, sets: e.sets, reps: [...info.reps], ...(muscle ? { muscle } : {}) } : e)),
                };
              }
              return { ...d, exercises: [...d.exercises, { name, sets: 3, reps: [...info.reps], ...(muscle ? { muscle } : {}) }] };
            });
            return { name: 'edit', draft: { ...v.draft, days }, isNew: v.isNew };
          });
        }}
      />
    );
  }

  const valid = draft.name.trim() && draft.days.length && draft.days.every((d) => d.name.trim() && d.exercises.length);
  const save = () => {
    if (!valid) {
      Alert.alert('Almost there', 'Give the program a name, and every workout a name and at least one exercise.');
      return;
    }
    // Saved while still typing the reps, the two ends can be the wrong way round.
    const inOrder = (e) => (e.reps?.[0] > e.reps?.[1] ? { ...e, reps: [e.reps[1], e.reps[0]] } : e);
    const days = draft.days.map((d) => ({ ...d, name: d.name.trim().slice(0, 30), exercises: d.exercises.map(inOrder) }));
    onSave({ ...draft, name: draft.name.trim().slice(0, 40), days });
  };
  const dayMenu = (i) =>
    showActions(draft.days[i].name || `Workout ${i + 1}`, [
      i > 0 ? { label: 'Move up', onPress: () => setDraft((p) => ({ ...p, days: move(p.days, i, -1) })) } : null,
      i < draft.days.length - 1 ? { label: 'Move down', onPress: () => setDraft((p) => ({ ...p, days: move(p.days, i, 1) })) } : null,
      {
        label: 'Duplicate',
        onPress: () =>
          setDraft((p) => {
            const copy = { ...JSON.parse(JSON.stringify(p.days[i])), id: newId('d'), name: `${p.days[i].name} 2`.slice(0, 30) };
            return { ...p, days: [...p.days.slice(0, i + 1), copy, ...p.days.slice(i + 1)] };
          }),
      },
      draft.days.length > 1
        ? { label: 'Delete workout', destructive: true, onPress: () => setDraft((p) => ({ ...p, days: p.days.filter((_, j) => j !== i) })) }
        : null,
    ].filter(Boolean));
  const exMenu = (i, k) => {
    const list = draft.days[i].exercises;
    showActions(list[k].name, [
      { label: 'Swap for another', onPress: () => setView((v) => ({ ...v, name: 'pick', day: i, replace: k })) },
      k > 0 ? { label: 'Move up', onPress: () => setDay(i, (d) => ({ ...d, exercises: move(d.exercises, k, -1) })) } : null,
      k < list.length - 1 ? { label: 'Move down', onPress: () => setDay(i, (d) => ({ ...d, exercises: move(d.exercises, k, 1) })) } : null,
      { label: 'Remove', destructive: true, onPress: () => setDay(i, (d) => ({ ...d, exercises: d.exercises.filter((_, j) => j !== k) })) },
    ].filter(Boolean));
  };

  const header = <SheetHeader left="Cancel" onLeft={cancel} title={view.isNew ? 'New program' : 'Edit program'} right="Save" onRight={save} />;
  return (
    <>
      <SheetScroll header={header} headerStyle={{ backgroundColor: colors.bg }} contentStyle={styles.body}>
        <Text style={styles.section}>NAME</Text>
        <TextInput
          value={draft.name}
          onChangeText={(name) => setDraft((p) => ({ ...p, name }))}
          style={styles.nameInput}
          placeholder="Program name"
          placeholderTextColor={colors.muted}
          maxLength={40}
          accessibilityLabel="Program name"
        />
        <View style={[styles.rowBetween, { marginTop: 16 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Workouts a week</Text>
            <Text style={styles.cardMeta}>Your weekly goal. The workouts below go in turn.</Text>
          </View>
          <Stepper value={draft.perWeek} min={1} max={7} label="Workouts a week" onChange={(perWeek) => setDraft((p) => ({ ...p, perWeek }))} />
        </View>

        {draft.days.map((d, i) => (
          <View key={d.id} style={styles.dayCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.dayNumber}>{i + 1}</Text>
              <TextInput
                value={d.name}
                onChangeText={(name) => setDay(i, (x) => ({ ...x, name }))}
                style={styles.dayInput}
                placeholder={`Workout ${i + 1}`}
                placeholderTextColor={colors.muted}
                maxLength={30}
                accessibilityLabel={`Name of workout ${i + 1}`}
              />
              <Pressable onPress={() => dayMenu(i)} accessibilityRole="button" accessibilityLabel={`Options for ${d.name || `workout ${i + 1}`}`} hitSlop={8} style={styles.more}>
                <Ionicons name="ellipsis-horizontal" size={20} color={colors.muted} />
              </Pressable>
            </View>
            {d.exercises.length === 0 ? <Text style={styles.cardMeta}>No exercises yet.</Text> : null}
            {d.exercises.map((e, k) => {
              const info = exerciseInfo(e.name, training, e);
              const reps = e.reps || info.reps;
              return (
                <View key={`${e.name}-${k}`} style={styles.editEx}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.exName} numberOfLines={1}>
                        {e.name}
                      </Text>
                      <Text style={styles.cardMeta}>{MUSCLES[info.muscle]?.label ?? 'Other'}</Text>
                    </View>
                    <Pressable onPress={() => exMenu(i, k)} accessibilityRole="button" accessibilityLabel={`Options for ${e.name}`} hitSlop={8} style={styles.more}>
                      <Ionicons name="ellipsis-horizontal" size={20} color={colors.muted} />
                    </Pressable>
                  </View>
                  <View style={styles.editControls}>
                    <Text style={styles.ctrlLabel}>Sets</Text>
                    <Stepper value={e.sets} min={1} max={10} label={`Sets of ${e.name}`} onChange={(sets) => setEx(i, k, (x) => ({ ...x, sets }))} />
                    <Text style={[styles.ctrlLabel, { marginLeft: 14 }]}>{info.secs ? 'Secs' : 'Reps'}</Text>
                    <RepField
                      value={reps[0]}
                      label={`Lowest ${info.secs ? 'seconds' : 'reps'} for ${e.name}`}
                      onType={(n) => setEx(i, k, (x) => ({ ...x, reps: [n, (x.reps || reps)[1]] }))}
                      onCommit={(n) => setEx(i, k, (x) => ({ ...x, reps: [n, Math.max(n, (x.reps || reps)[1])] }))}
                    />
                    <Text style={styles.ctrlLabel}>–</Text>
                    <RepField
                      value={reps[1]}
                      label={`Highest ${info.secs ? 'seconds' : 'reps'} for ${e.name}`}
                      onType={(n) => setEx(i, k, (x) => ({ ...x, reps: [(x.reps || reps)[0], n] }))}
                      onCommit={(n) => setEx(i, k, (x) => ({ ...x, reps: [Math.min(n, (x.reps || reps)[0]), n] }))}
                    />
                  </View>
                </View>
              );
            })}
            <Pressable
              onPress={() => setView((v) => ({ ...v, name: 'pick', day: i, replace: null }))}
              accessibilityRole="button"
              accessibilityLabel={`Add an exercise to ${d.name || `workout ${i + 1}`}`}
              style={({ pressed }) => [styles.addEx, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Ionicons name="add" size={20} color={colors.accentText} />
              <Text style={styles.addExText}>Add exercise</Text>
            </Pressable>
          </View>
        ))}
        <Pressable
          onPress={() =>
            setDraft((p) => ({ ...p, days: [...p.days, { id: newId('d'), name: `Workout ${String.fromCharCode(65 + (p.days.length % 26))}`, exercises: [] }] }))
          }
          accessibilityRole="button"
          style={({ pressed }) => [styles.createCard, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="add" size={22} color={colors.accentText} />
          <Text style={styles.createText}>Add a workout</Text>
        </Pressable>
        <Text style={styles.note}>Tip: 10–20 hard sets per muscle a week, spread over 2 or more workouts, is where most people grow best.</Text>
      </SheetScroll>
      <KeyboardDoneBar />
    </>
  );
}

const styles = accentStyles(() => ({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, backgroundColor: colors.bg },
  side: { width: 76, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  link: { color: colors.accentText, fontSize: 17 },
  body: { padding: 20, paddingBottom: 80 },
  section: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.5, marginBottom: 8 },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 18, marginBottom: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingLeft: 14, paddingVertical: 12, marginBottom: 8, minHeight: 64 },
  cardOn: { borderColor: colors.accent2 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  cardMeta: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  more: { width: MIN_TAP, minHeight: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  createCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderHi, minHeight: 52, marginTop: 4 },
  createText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  chip: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.cardAlt },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  libCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, marginTop: 8 },
  libMeta: { color: colors.accentText, fontSize: 13, fontWeight: '600', marginTop: 2 },
  bigTitle: { color: colors.text, fontSize: 24, fontWeight: '800' },
  meta: { color: colors.accentText, fontSize: 14, fontWeight: '600', marginTop: 4 },
  blurb: { color: colors.text, fontSize: 15, lineHeight: 21, marginTop: 10 },
  dayCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, marginTop: 12 },
  dayName: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 4 },
  dayNumber: { color: colors.muted, fontSize: 15, fontWeight: '800', width: 18, ...numBold },
  dayInput: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700', minHeight: MIN_TAP, paddingVertical: 6 },
  exRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 30, gap: 10 },
  exName: { color: colors.text, fontSize: 15, flexShrink: 1 },
  exSets: { color: colors.muted, fontSize: 14, ...numBold, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 16 },
  primary: { marginTop: 20, backgroundColor: colors.accent, borderRadius: 14, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: textOn(colors.accent), fontSize: 17, fontWeight: '800' },
  secondary: { marginTop: 10, borderRadius: 14, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.accentText },
  secondaryText: { color: colors.accentText, fontSize: 16, fontWeight: '700' },
  nameInput: { color: colors.text, fontSize: 18, fontWeight: '700', backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, minHeight: 50 },
  editEx: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 8, marginTop: 8 },
  editControls: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  ctrlLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 10 },
  stepBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  stepValue: { color: colors.text, fontSize: 16, minWidth: 18, textAlign: 'center', ...numBold },
  repInput: { color: colors.text, fontSize: 16, backgroundColor: colors.cardAlt, borderRadius: 10, width: 46, height: 36, textAlign: 'center', ...numBold },
  addEx: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: MIN_TAP, marginTop: 6 },
  addExText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
}));
