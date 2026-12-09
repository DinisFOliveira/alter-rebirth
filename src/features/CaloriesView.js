import React, { useContext, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AddFoodSheet from './AddFoodSheet';
import { Button, Card, KEYBOARD_DONE, ProgressBar, PromptModal, showActions } from './components';
import { addDays, parseDay } from './dates';
import { proteinSuggestions } from './food';
import GoalSetupSheet from './GoalSetupSheet';
import { TabContext } from './nav';
import { nowHHMM } from './clock';
import { foodEmoji } from './foodEmoji';
import { QUICK_ADD, dayLog, entryTotals, goalNumbers, mealForTime, projection, remaining, weeklyLabel } from './nutrition';
import PlanCard from './PlanCard';
import { NumberField, fmt, fmtKg, parseNumber } from './planUi';
import { useNow } from './now';
import { dayKey, useStore } from './store';
import { colors, MIN_TAP, num, numBold, pixel } from './theme';
import WeekStrip from './WeekStrip';

const MAX_BACK = 60;
/** Macro colours: protein, carbs, fat, and a bar that has gone past its goal. */
const MACRO = { p: '#FF7A59', c: '#2BD9A6', f: '#FFC845', over: '#C98B55' };

function ask(title, text, okLabel, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${text}`)) onOk();
    return;
  }
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: okLabel, style: 'destructive', onPress: onOk },
  ]);
}

const latestWeight = (state, upTo) => {
  const days = Object.keys(state.body.weights)
    .filter((d) => d <= upTo)
    .sort();
  return days.length ? state.body.weights[days[days.length - 1]] : null;
};

/** The calorie diary: goal − food + exercise = remaining, meals, exercise and your goal. */
export default function CaloriesView() {
  const { state, logWeight, addDiary, deleteDiary, updateDiary, copyMeal, addBurn, deleteBurn, saveMeal, finishDiary, setDayNote } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const [picked, setPicked] = useState(null); // a day key; null is today
  const oldest = dayKey(addDays(now, -MAX_BACK));
  const day = picked && picked < today ? (picked < oldest ? oldest : picked) : today;
  const back = Math.round((parseDay(today) - parseDay(day)) / 86400000);
  const yesterday = dayKey(addDays(parseDay(day), -1));
  const dayLabel =
    back === 0 ? 'Today' : back === 1 ? 'Yesterday' : parseDay(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
  const monthLabel = parseDay(day).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }).toUpperCase();
  // The arrows move a week, landing on the same weekday (never past today or before the oldest day).
  const moveWeek = (n) => {
    const d = dayKey(addDays(parseDay(day), 7 * n));
    setPicked(d > today ? null : d < oldest ? oldest : d);
  };
  const pick = (d) => setPicked(d === today ? null : d);
  const [adding, setAdding] = useState(null); // the time ('HH:MM') food is being added at
  const [setup, setSetup] = useState(false);
  const [editing, setEditing] = useState(null); // diary entry
  const [saving, setSaving] = useState(null); // an hour's food to save as one of your meals
  const [noting, setNoting] = useState(false);
  const [burn, setBurn] = useState(null); // { name, kcal } while adding exercise

  const goal = state.nutrition?.goal;
  const r = remaining(state, day);
  const t = r.targets;
  const over = r.left < 0;
  const weight = state.body.weights[day];
  const lastKg = latestWeight(state, day);
  // Where days like this one lead: only once you say the day is fully logged, so it isn't half a day.
  const finished = !!state.nutrition?.done?.[day];
  const proj = finished ? projection(state, day, lastKg) : null;
  const proteinLeft = t.protein - r.food.protein;
  const ideas = back === 0 && r.food.kcal > 0 && proteinLeft > 0 ? proteinSuggestions(proteinLeft) : [];
  const g = goal?.mode === 'custom' ? goalNumbers(goal) : null;
  const log = dayLog(state, day);
  const yesterdayCount = (state.nutrition?.diary?.[yesterday] || []).length;
  const note = state.nutrition?.notes?.[day] || '';
  // New food goes in at the time it is now (on any day you look at).
  const nowAt = nowHHMM(now);

  const entryMenu = (e) =>
    showActions(e.name, [
      { label: 'Change servings', onPress: () => setEditing(e) },
      { label: 'Delete', destructive: true, onPress: () => deleteDiary(day, e.id) },
    ]);

  // Tapping an hour's time: keep that food as one of your meals, or clear it.
  const groupMenu = (grp) =>
    showActions(grp.hour, [
      { label: 'Save as one of my meals', onPress: () => setSaving(grp) },
      {
        label: 'Delete this food',
        destructive: true,
        onPress: () =>
          ask('Delete this food?', `${grp.entries.length} item${grp.entries.length === 1 ? '' : 's'} at ${grp.hour} will be removed.`, 'Delete', () =>
            grp.entries.forEach((e) => deleteDiary(day, e.id))
          ),
      },
    ]);

  const noteMenu = () =>
    note
      ? showActions('Note', [
          { label: 'Edit note', onPress: () => setNoting(true) },
          { label: 'Delete note', destructive: true, onPress: () => setDayNote(day, '') },
        ])
      : setNoting(true);

  const burnKcal = burn ? parseNumber(burn.kcal, 1, 5000) : null;
  const addBurnNow = () => {
    if (!burn?.name.trim() || burnKcal == null) return;
    addBurn(day, { name: burn.name.trim(), kcal: Math.round(burnKcal) });
    setBurn(null);
  };

  return (
    <View>
      {!goal ? (
        <Card style={{ borderColor: colors.accentText }}>
          <Text style={styles.cardTitle}>🎯 Set your calorie goal</Text>
          <Button label="Set my goal" onPress={() => setSetup(true)} style={{ marginTop: 12 }} />
        </Card>
      ) : null}

      <View style={styles.head}>
        <Pressable onPress={() => setPicked(null)} accessibilityRole="button" accessibilityLabel={`${dayLabel}. Go to today`} style={{ flex: 1 }}>
          <Text style={styles.headDay} numberOfLines={1} accessibilityLiveRegion="polite">
            {dayLabel}
          </Text>
          <Text style={styles.headMonth}>{monthLabel}</Text>
        </Pressable>
        <Pressable onPress={() => moveWeek(-1)} disabled={day <= oldest} accessibilityRole="button" accessibilityLabel="Previous week" style={[styles.weekArrow, day <= oldest && { opacity: 0.3 }]}>
          <Ionicons name="chevron-back" size={20} color={colors.muted} />
        </Pressable>
        <Pressable onPress={() => moveWeek(1)} disabled={back === 0} accessibilityRole="button" accessibilityLabel="Next week" style={[styles.weekArrow, back === 0 && { opacity: 0.3 }]}>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>
      </View>

      <WeekStrip state={state} selected={day} today={today} oldest={oldest} onPick={pick} />

      <View
        style={styles.kcalRow}
        accessible
        accessibilityLabel={`${fmt(r.food.kcal)} of ${fmt(t.kcal + r.exercise.kcal)} kcal, ${over ? `${fmt(-r.left)} over` : `${fmt(r.left)} left`}`}
      >
        <View style={styles.kcalEaten}>
          <Text style={styles.kcalBig}>{fmt(r.food.kcal)}</Text>
          <Text style={styles.kcalOf}>/ {fmt(t.kcal + r.exercise.kcal)} kcal</Text>
        </View>
        <Text style={[styles.kcalLeft, over && { color: colors.danger }]}>
          {fmt(Math.abs(r.left))} {over ? 'over' : 'left'}
        </Text>
      </View>
      <ProgressBar value={r.food.kcal / Math.max(1, t.kcal + r.exercise.kcal)} color={over ? colors.danger : colors.blue} height={6} />
      <Text style={styles.goalLabel}>
        {t.label}
        {r.exercise.kcal ? ` · includes ${fmt(r.exercise.kcal)} kcal from exercise` : ''}
      </Text>
      <View style={styles.macros}>
        {[
          ['PROTEIN', r.food.protein, t.protein, MACRO.p],
          ['CARBS', r.food.carbs, t.carbs, MACRO.c],
          ['FAT', r.food.fat, t.fat, MACRO.f],
        ].map(([label, got, want, color]) => (
          <View key={label} style={styles.macro} accessible accessibilityLabel={`${label.toLowerCase()}: ${Math.round(got)} of ${want} grams`}>
            <Text style={styles.macroLabel}>{label}</Text>
            <View style={styles.macroValueRow}>
              <Text style={styles.macroValue}>{Math.round(got)}</Text>
              <Text style={styles.macroOf}>/ {want} g</Text>
            </View>
            <ProgressBar value={want ? got / want : 0} color={want && got > want * 1.05 ? MACRO.over : color} height={4} />
          </View>
        ))}
      </View>
      {r.legacy ? <Text style={styles.note}>Logged before the diary: only the totals. Adding food turns them into a “Quick add”.</Text> : null}
      {ideas.length ? (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.noteStrong}>🥩 {Math.round(proteinLeft)} g protein to go. Tap one to add it:</Text>
          <View style={styles.ideas}>
            {ideas.map((i) => (
              <Pressable
                key={i.key}
                onPress={() => addDiary(day, mealForTime(nowAt), { name: i.text, serving: '', kcal: i.kcal, protein: i.protein, carbs: 0, fat: 0 }, 1, nowAt)}
                accessibilityRole="button"
                style={styles.idea}
              >
                <Text style={styles.ideaText}>+ {i.text}</Text>
                <Text style={styles.ideaMeta}>
                  {i.protein} g · {i.kcal} kcal
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {log.length ? (
        <View style={{ marginTop: 18 }}>
          {log.map((grp) => (
            <View key={grp.hour}>
              <View style={styles.groupHead}>
                <Pressable onPress={() => groupMenu(grp)} accessibilityRole="button" accessibilityLabel={`${grp.hour}, ${fmt(grp.totals.kcal)} kcal. Options`} style={styles.groupTimeBtn}>
                  <Text style={styles.groupTime}>{grp.hour}</Text>
                </Pressable>
                <View style={styles.groupLine} />
                <Text style={styles.groupKcal}>{fmt(grp.totals.kcal)} kcal</Text>
                <Pressable onPress={() => setAdding(grp.hour)} accessibilityRole="button" accessibilityLabel={`Add food at ${grp.hour}`} style={styles.groupAdd} hitSlop={4}>
                  <Ionicons name="add" size={26} color={colors.text} />
                </Pressable>
              </View>
              {grp.entries.map((e) => (
                <EntryRow key={e.id} e={e} onPress={() => entryMenu(e)} />
              ))}
            </View>
          ))}
          <Pressable onPress={() => setAdding(nowAt)} accessibilityRole="button" style={styles.addFoodRow}>
            <Ionicons name="add" size={24} color={colors.text} />
            <Text style={styles.addFoodText}>Add food</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.empty}>
          <Ionicons name="restaurant-outline" size={40} color={colors.muted} />
          <Text style={styles.emptyTitle}>Nothing logged</Text>
          <Text style={styles.emptyText}>Add what you ate, or copy from a day you’ve already logged.</Text>
          <Button label="＋  Add food" onPress={() => setAdding(nowAt)} style={styles.emptyBtn} />
          <Button
            label={`Copy from ${back === 0 ? 'yesterday' : 'the day before'}`}
            outline
            color={colors.text}
            disabled={!yesterdayCount}
            onPress={() => copyMeal(yesterday, day, null)}
            style={[styles.emptyBtn, { marginTop: 10 }]}
          />
        </View>
      )}

      <Pressable onPress={noteMenu} accessibilityRole="button" accessibilityLabel={note ? `Note: ${note}` : 'Add a note for this day'} style={styles.noteRow}>
        <Ionicons name="create-outline" size={22} color={colors.muted} />
        <Text style={[styles.noteText, note && { color: colors.text }]} numberOfLines={2}>
          {note || 'Add a note for this day'}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </Pressable>

      <View style={styles.weightRow}>
        <View style={{ flex: 1 }}>
          <NumberField label={`Weight · ${dayLabel.toLowerCase()}`} unit="kg" value={weight} decimals={1} min={30} max={300} onCommit={(kg) => logWeight(day, kg)} />
        </View>
      </View>

      <Card style={styles.mealCard}>
        <View style={styles.mealHead}>
          <Text style={styles.mealTitle}>🏃 Exercise</Text>
          <Text style={styles.mealKcal}>{r.exercise.kcal ? fmt(r.exercise.kcal) : ''}</Text>
        </View>
        {r.exercise.list.map((e) => (
          <Pressable
            key={e.id}
            onPress={e.auto ? undefined : () => ask('Delete this exercise?', `${e.name}, ${e.kcal} kcal`, 'Delete', () => deleteBurn(day, e.id))}
            disabled={e.auto}
            accessibilityRole={e.auto ? 'text' : 'button'}
            accessibilityLabel={`${e.name}, ${e.kcal} calories`}
            style={styles.exEntry}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.entryName}>{e.name}</Text>
              {e.auto ? <Text style={styles.entryMeta}>From today’s finished workout in Train</Text> : null}
            </View>
            <Text style={styles.entryKcal}>{fmt(e.kcal)}</Text>
          </Pressable>
        ))}
        {burn ? (
          <View style={{ gap: 8, marginTop: 6 }}>
            <TextInput
              value={burn.name}
              onChangeText={(v) => setBurn((b) => ({ ...b, name: v }))}
              placeholder="e.g. Football, 60 min"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Exercise name"
              style={styles.input}
              maxLength={40}
              autoFocus
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={burn.kcal}
                onChangeText={(v) => setBurn((b) => ({ ...b, kcal: v }))}
                placeholder="kcal burned"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                inputAccessoryViewID={KEYBOARD_DONE}
                accessibilityLabel="Calories burned"
                style={[styles.input, { flex: 1 }]}
                maxLength={5}
              />
              <Button label="Add" disabled={!burn.name.trim() || burnKcal == null} onPress={addBurnNow} style={{ flex: 1 }} />
            </View>
            <Pressable onPress={() => setBurn(null)} accessibilityRole="button" style={styles.addRow}>
              <Text style={[styles.addText, { color: colors.muted }]}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setBurn({ name: '', kcal: '' })} accessibilityRole="button" accessibilityLabel="Add exercise" style={styles.addRow}>
            <Text style={styles.addText}>+ Add exercise</Text>
          </Pressable>
        )}
      </Card>

      {r.food.kcal > 0 && finished ? (
        <View style={styles.projection} accessible>
          <Text style={styles.projText}>
            {'✓ Log finished. '}
            {proj != null ? (
              <>
                If every day were like this one, you would weigh about <Text style={styles.projKg}>{fmtKg(proj)} kg</Text> in 5 weeks.
              </>
            ) : (
              'Log your weight to see where days like this one lead.'
            )}
          </Text>
          {r.food.kcal < (g?.min ?? 1200) ? (
            <Text style={styles.lowNote}>
              ⚠️ That is under {fmt(g?.min ?? 1200)} kcal: too little to keep up for long. Eat closer to your goal so the progress lasts.
            </Text>
          ) : null}
          <Pressable onPress={() => finishDiary(day, false)} accessibilityRole="button" style={styles.change}>
            <Text style={styles.link}>Not finished yet</Text>
          </Pressable>
        </View>
      ) : r.food.kcal > 0 ? (
        <Button label={`✓ Finish ${back === 0 ? "today's" : "this day's"} log`} outline color={colors.accent2} onPress={() => finishDiary(day)} style={{ marginBottom: 14 }} />
      ) : null}

      {goal?.mode === 'custom' && g ? (
        <Card>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>🎯 Your goal</Text>
            <Pressable onPress={() => setSetup(true)} accessibilityRole="button" style={styles.change}>
              <Text style={styles.link}>Change</Text>
            </Pressable>
          </View>
          <Text style={styles.goalLine}>
            {weeklyLabel(g.weekly)} · {fmt(g.kcal)} kcal a day
          </Text>
          <Text style={styles.muted}>
            {`Burn before workouts ≈ ${fmt(g.maintenance)} kcal · started at ${fmtKg(goal.weightKg)} kg`}
            {goal.goalKg != null ? ` · goal ${fmtKg(goal.goalKg)} kg` : ''}
            {goal.goalKg != null && lastKg != null && g.weekly ? ` · ${fmtKg(Math.abs(goal.goalKg - lastKg))} kg to go` : ''}
          </Text>
        </Card>
      ) : null}

      {goal?.mode === 'plan' || !goal ? (
        <>
          <PlanCard />
          {goal ? (
            <Pressable onPress={() => setSetup(true)} accessibilityRole="button" style={styles.changeGoal}>
              <Text style={styles.link}>Change goal (lose, maintain or gain instead)</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}

      <AddFoodSheet visible={!!adding} day={day} at={adding} onClose={() => setAdding(null)} />
      <GoalSetupSheet visible={setup} onClose={() => setSetup(false)} />
      <PromptModal
        visible={!!editing}
        title={editing ? `Servings of ${editing.name}` : 'Servings'}
        placeholder="e.g. 1.5"
        keyboardType="decimal-pad"
        submitLabel="Save"
        initial={editing ? { text: String(editing.servings ?? 1) } : undefined}
        onSubmit={(text) => {
          const n = parseNumber(text, 0.1, 50);
          if (editing && n != null) updateDiary(day, editing.id, { servings: n });
        }}
        onClose={() => setEditing(null)}
      />
      <PromptModal
        visible={!!saving}
        title="Save as one of my meals"
        placeholder="e.g. My usual lunch"
        submitLabel="Save"
        onSubmit={(name) => {
          if (saving) saveMeal({ name, kcal: saving.totals.kcal, protein: Math.round(saving.totals.protein), carbs: Math.round(saving.totals.carbs), fat: Math.round(saving.totals.fat) });
        }}
        onClose={() => setSaving(null)}
      />
      <PromptModal
        visible={noting}
        title="Note for this day"
        placeholder="e.g. Dinner out, guessed the portions"
        submitLabel="Save"
        initial={note ? { text: note } : undefined}
        onSubmit={(text) => setDayNote(day, text)}
        onClose={() => setNoting(false)}
      />
    </View>
  );
}

/** One food in the day's list: a picture, the name, amount · brand · time, its macros and calories. */
function EntryRow({ e, onPress }) {
  const x = entryTotals(e);
  const n = e.servings ?? 1;
  const quick = e.name === QUICK_ADD;
  const emoji = quick ? null : foodEmoji(e.name);
  const amount = e.grams ? `${Math.round(e.grams * n)} g` : e.serving ? `${n === 1 ? '' : `${n} × `}${e.serving}` : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${e.name}, ${x.kcal} calories, at ${e.at}`}
      accessibilityHint="Change the servings or delete it"
      style={({ pressed }) => [styles.entry, pressed && { opacity: 0.7 }]}
    >
      <View style={styles.entryPic}>
        {emoji ? <Text style={styles.entryEmoji}>{emoji}</Text> : <Ionicons name={quick ? 'flash-outline' : 'restaurant-outline'} size={20} color={colors.muted} />}
      </View>
      <View style={styles.entryBody}>
        <Text style={styles.entryName} numberOfLines={1}>
          {e.name}
        </Text>
        <Text style={styles.entryMeta} numberOfLines={1}>
          {[amount, e.brand || null, e.at].filter(Boolean).join(' · ')}
        </Text>
        <View style={styles.entryMacros}>
          {[
            ['P', x.protein, MACRO.p],
            ['C', x.carbs, MACRO.c],
            ['F', x.fat, MACRO.f],
          ].map(([k, v, c]) => (
            <Text key={k} style={styles.entryMacro}>
              <Text style={{ color: c }}>{k}</Text> {Math.round(v)}
            </Text>
          ))}
        </View>
      </View>
      <View style={styles.entryRight}>
        <Text style={styles.entryKcal}>{fmt(x.kcal)}</Text>
        <Text style={styles.entryUnit}>kcal</Text>
      </View>
    </Pressable>
  );
}

/** Today's calories in one line, on the Today tab. Tapping it opens the diary in Train. */
export function CaloriesMini() {
  const { state, setPref } = useStore();
  const openTab = useContext(TabContext);
  const today = dayKey(useNow());
  const r = remaining(state, today);
  const t = r.targets;
  const goal = state.nutrition?.goal;
  const open = () => {
    setPref('trainView', 'calories');
    openTab?.('train');
  };
  return (
    <Pressable onPress={open} accessibilityRole="button" accessibilityHint="Opens your food diary in Train" style={({ pressed }) => [styles.mini, { borderColor: t.color }, pressed && { opacity: 0.8 }]}>
      <View style={[styles.miniIcon, { backgroundColor: `${t.color}1F` }]}>
        <Ionicons name="restaurant" size={17} color={t.color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.miniTitle}>
          {!goal
            ? 'Set up your calorie goal'
            : r.food.kcal
              ? `${fmt(Math.abs(r.left))} kcal ${r.left < 0 ? 'over' : 'left'}`
              : `${fmt(t.kcal)} kcal to eat today`}
        </Text>
        {goal ? (
          <Text style={styles.miniSub}>
            {`${fmt(r.food.kcal)} eaten · protein ${Math.round(r.food.protein)}/${t.protein} g · ${t.label}`}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  headDay: { color: colors.text, fontSize: 26, fontWeight: '800' },
  headMonth: { color: colors.muted, fontSize: 12, letterSpacing: 1.5, marginTop: 2, ...pixel },
  weekArrow: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  kcalBig: { color: colors.text, fontSize: 34, ...numBold },
  kcalEaten: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexShrink: 1 },
  kcalOf: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  kcalLeft: { color: colors.muted, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  goalLabel: { color: colors.muted, fontSize: 12, marginTop: 8 },
  macros: { flexDirection: 'row', gap: 14, marginTop: 16 },
  macro: { flex: 1, gap: 6 },
  macroLabel: { color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  macroValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  macroValue: { color: colors.text, fontSize: 18, ...numBold },
  macroOf: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, marginTop: 6 },
  groupTimeBtn: { minHeight: MIN_TAP, justifyContent: 'center' },
  groupTime: { color: colors.muted, fontSize: 15, fontWeight: '700', ...num },
  groupLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  groupKcal: { color: colors.muted, fontSize: 14, ...num },
  groupAdd: { width: 36, minHeight: MIN_TAP, alignItems: 'flex-end', justifyContent: 'center' },
  entryPic: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  entryEmoji: { fontSize: 26 },
  entryBody: { flex: 1, gap: 3 },
  entryMacros: { flexDirection: 'row', gap: 14 },
  entryMacro: { color: colors.muted, fontSize: 13, fontWeight: '600', ...num },
  entryRight: { alignItems: 'flex-end' },
  entryUnit: { color: colors.muted, fontSize: 12 },
  addFoodRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  addFoodText: { color: colors.text, fontSize: 17, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 32, paddingHorizontal: 12 },
  emptyTitle: { color: colors.text, fontSize: 19, fontWeight: '800', marginTop: 12 },
  emptyText: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 6, marginBottom: 18 },
  emptyBtn: { alignSelf: 'stretch' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border, marginBottom: 16 },
  noteText: { flex: 1, color: colors.muted, fontSize: 15 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 10 },
  noteStrong: { color: colors.text, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  ideas: { gap: 6 },
  idea: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.cardAlt, borderRadius: 12, paddingHorizontal: 12, minHeight: MIN_TAP },
  ideaText: { color: colors.text, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  ideaMeta: { color: colors.muted, fontSize: 12 },
  weightRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  mealCard: { paddingVertical: 8, paddingHorizontal: 16 },
  mealHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: MIN_TAP },
  mealTitle: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  mealKcal: { color: colors.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  more: { width: 36, minHeight: MIN_TAP, alignItems: 'flex-end', justifyContent: 'center' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10 },
  exEntry: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingVertical: 6 },
  entryName: { color: colors.text, fontSize: 16, fontWeight: '600' },
  entryMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  entryKcal: { color: colors.text, fontSize: 18, ...numBold },
  addRow: { minHeight: MIN_TAP, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  addText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  input: { backgroundColor: colors.cardAlt, borderRadius: 12, paddingHorizontal: 12, color: colors.text, fontSize: 15, minHeight: MIN_TAP },
  projection: { backgroundColor: '#14241F', borderRadius: 14, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#1F5B4A' },
  projText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  projKg: { color: colors.accent2, fontWeight: '800' },
  lowNote: { color: colors.fire, fontSize: 13, lineHeight: 18, marginTop: 8 },
  goalLine: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 6 },
  change: { minHeight: MIN_TAP, justifyContent: 'center' },
  changeGoal: { minHeight: MIN_TAP, alignItems: 'center', justifyContent: 'center', marginTop: -4, marginBottom: 10 },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 14 },
  miniIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  miniTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  miniSub: { color: colors.muted, fontSize: 13, marginTop: 3 },
});
