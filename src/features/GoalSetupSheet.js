import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, KEYBOARD_DONE, KeyboardDoneBar, PageSheet } from './components';
import { addDays, dayKey } from './dates';
import { ACTIVITIES, AIMS, SPLITS, WEEKLY, goalNumbers, weeklyLabel } from './nutrition';
import { fmt, fmtKg, parseNumber } from './planUi';
import { DEFAULT_PLAN, isCustomPlan, lowestKg, shortDate } from './plan';
import PlanFields from './PlanFields';
import { useNow } from './now';
import { useStore } from './store';
import { SheetScroll, useBackStep } from './sheets';
import { accentStyles, colors, MIN_TAP, numBold } from './theme';

/** Asks your goal, activity, weekly pace, body and weights, then shows the calories and macros. */
export default function GoalSetupSheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <Wizard onClose={onClose} />
    </PageSheet>
  );
}

/** What the plan knows about you, or nothing while it's still the number everyone starts with. */
const known = (state, key) => (state.plan[key] === DEFAULT_PLAN[key] ? null : state.plan[key]);

/** What you weigh now: your last weigh-in, or what you said for the goal you have when there is none since. */
const latestWeight = (state, saved) => {
  const last = Object.keys(state.body.weights).sort().at(-1);
  if (saved?.weightKg && !(last > (saved.set || ''))) return saved.weightKg;
  return last ? state.body.weights[last] : known(state, 'startWeight');
};

function Wizard({ onClose }) {
  const { state, setNutritionGoal } = useStore();
  const now = useNow();
  const today = dayKey(now);
  const saved = state.nutrition?.goal?.mode === 'custom' ? state.nutrition.goal : null;
  const [d, setD] = useState(() => ({
    // Nothing is picked for you the first time: a wrong answer left as it was gives a wrong goal.
    aim: saved?.aim || (state.nutrition?.goal?.mode === 'plan' ? 'plan' : null),
    activity: saved?.activity || null,
    weekly: saved?.weekly ?? -0.5,
    sex: saved?.sex || null,
    age: String(saved?.age ?? known(state, 'age') ?? ''),
    height: String(saved?.heightCm ?? known(state, 'heightCm') ?? ''),
    weight: String(latestWeight(state, saved) ?? ''),
    goalKg: saved?.goalKg != null ? String(saved.goalKg) : '',
    split: saved?.split || 'protein',
  }));
  const [step, setStep] = useState(0);
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const goBack = () => setStep((s) => s - 1);
  useBackStep(step > 0 ? goBack : undefined);

  const age = parseNumber(d.age, 13, 90);
  const heightCm = parseNumber(d.height, 120, 230);
  const weightKg = parseNumber(d.weight, 30, 300);
  const goalKg = d.goalKg.trim() ? parseNumber(d.goalKg, 30, 300) : null;
  const plan = d.aim === 'plan';
  const maintain = d.aim === 'maintain';
  const goal = {
    mode: 'custom',
    aim: d.aim,
    activity: d.activity,
    weekly: maintain ? 0 : d.weekly,
    sex: d.sex,
    age,
    heightCm,
    weightKg,
    goalKg: maintain ? null : goalKg,
    split: d.split,
    set: today,
  };
  const wrongWay = goalKg != null && weightKg != null && ((d.aim === 'lose' && goalKg >= weightKg) || (d.aim === 'gain' && goalKg <= weightKg));

  // Losing stops at the lightest healthy weight for your height.
  const low = d.aim === 'lose' && heightCm ? lowestKg(heightCm) : null;
  const alreadyLow = low != null && weightKg != null && weightKg <= low;
  const tooLow = low != null && goalKg != null && goalKg < low;

  // The steps for this goal: the year plan needs none of the questions.
  const steps = plan
    ? ['aim', 'plan']
    : ['aim', 'activity', ...(maintain ? [] : ['weekly']), 'you', 'weight', 'result'];
  const key = steps[Math.min(step, steps.length - 1)];
  const valid = {
    you: !!d.sex && age != null && heightCm != null,
    weight: weightKg != null && (maintain || goalKg !== undefined) && !wrongWay && !tooLow && !alreadyLow,
  };
  const canNext = valid[key] ?? true;

  const pickAim = (aim) => {
    setD((x) => ({ ...x, aim, weekly: aim === 'gain' ? 0.25 : aim === 'lose' ? (x.weekly < 0 ? x.weekly : -0.5) : 0 }));
    setStep(1);
  };

  const finish = () => {
    setNutritionGoal(plan ? { mode: 'plan' } : goal);
    onClose();
  };

  const n = !plan && key === 'result' ? goalNumbers(goal) : null;

  const header = (
    <>
      <View style={styles.header}>
        {step > 0 ? (
          <Pressable onPress={goBack} style={styles.side} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8}>
            <Ionicons name="chevron-back" size={24} color={colors.accentText} />
          </Pressable>
        ) : (
          <View style={styles.side} />
        )}
        <Text style={styles.headerTitle} accessibilityRole="header">
          Calorie goal
        </Text>
        <Pressable onPress={onClose} style={[styles.side, { alignItems: 'flex-end' }]} accessibilityRole="button" hitSlop={16}>
          <Text style={styles.cancel}>Cancel</Text>
        </Pressable>
      </View>
      <View style={styles.dots} accessible accessibilityLabel={`Step ${step + 1} of ${steps.length}`}>
        {steps.map((s, i) => (
          <View key={s} style={[styles.dot, i <= step && { backgroundColor: colors.accentText }]} />
        ))}
      </View>
    </>
  );

  return (
    <View style={styles.screen}>
      <SheetScroll header={header} headerStyle={styles.top} contentStyle={styles.body}>
        {key === 'aim' ? (
          <>
            <Text style={styles.q}>What is your goal?</Text>
            {AIMS.map((a) => {
              const own = a.key === 'plan' && isCustomPlan(state.plan);
              const theirs = a.key !== 'plan' || own || state.nutrition?.goal?.mode === 'plan'; // is there a "my" in it yet?
              return (
                <Option
                  key={a.key}
                  on={d.aim === a.key}
                  onPress={() => pickAim(a.key)}
                  title={`${a.emoji}  ${own ? 'Follow my plan' : theirs ? a.label : 'Follow a year plan'}`}
                  hint={own ? `"${state.plan.name}": its phases, adjusted every Monday from your weight` : a.hint}
                />
              );
            })}
          </>
        ) : null}

        {key === 'plan' ? (
          <>
            <Text style={styles.q}>🗓️ {isCustomPlan(state.plan) ? 'Your plan' : 'Your year plan'}</Text>
            <Text style={styles.sub}>
              {isCustomPlan(state.plan)
                ? 'Calories follow the phase you are in, as your plan sets them. Every Monday they move by up to 150 kcal if your weight trend is off. Protein is set per kg of body weight.'
                : 'Calories follow the phase you are in: build from September, cut until 31 May, maintain over the summer. Every Monday they move by up to 150 kcal if your weight trend is off. Protein is set per kg of body weight.'}
            </Text>
            {isCustomPlan(state.plan) ? null : (
              <View style={{ marginTop: 16 }}>
                <Text style={styles.label}>Your numbers</Text>
                <Text style={[styles.sub, { marginBottom: 12 }]}>
                  {['startWeight', 'heightCm', 'age'].some((k) => known(state, k) != null)
                    ? 'The calories start from these, so make them yours.'
                    : 'These are only examples. Put your own in: the calories start from them.'}
                </Text>
                <PlanFields />
              </View>
            )}
            <Button label={isCustomPlan(state.plan) ? 'Use my plan' : 'Use my year plan'} onPress={finish} style={{ marginTop: 20 }} />
          </>
        ) : null}

        {key === 'activity' ? (
          <>
            <Text style={styles.q}>How active is your day?</Text>
            <Text style={styles.sub}>Don’t count workouts: they are added as exercise when you log them, so you can eat a bit more on those days.</Text>
            {ACTIVITIES.map((a) => (
              <Option key={a.key} on={d.activity === a.key} onPress={() => { set('activity', a.key); setStep((s) => s + 1); }} title={a.label} hint={a.hint} />
            ))}
          </>
        ) : null}

        {key === 'weekly' ? (
          <>
            <Text style={styles.q}>What is your weekly goal?</Text>
            <Text style={styles.sub}>
              {d.aim === 'lose'
                ? 'Slower keeps more muscle. 0.5 kg a week is a good pace for most people.'
                : 'Slow gains are mostly muscle. Faster than 0.5 kg a week is mostly fat.'}
            </Text>
            {WEEKLY[d.aim].map((w) => (
              <Option
                key={w}
                on={d.weekly === w}
                onPress={() => { set('weekly', w); setStep((s) => s + 1); }}
                title={weeklyLabel(w)}
                hint={w === -0.5 || w === 0.25 ? 'Recommended' : w === -1 ? 'Only with a lot to lose' : undefined}
              />
            ))}
          </>
        ) : null}

        {key === 'you' ? (
          <>
            <Text style={styles.q}>About you</Text>
            <Text style={styles.sub}>Used to estimate what your body burns at rest.</Text>
            <Text style={styles.label}>Sex</Text>
            <View style={styles.row}>
              {[
                ['male', 'Male'],
                ['female', 'Female'],
              ].map(([k, label]) => (
                <Pressable key={k} onPress={() => set('sex', k)} accessibilityRole="radio" aria-checked={d.sex === k} style={[styles.chip, d.sex === k && styles.chipOn]}>
                  <Text style={[styles.chipText, d.sex === k && { color: colors.text }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Field label="Age" unit="years" value={d.age} onChange={(v) => set('age', v)} bad={d.age !== '' && age == null} />
            <Field label="Height" unit="cm" value={d.height} onChange={(v) => set('height', v)} bad={d.height !== '' && heightCm == null} />
          </>
        ) : null}

        {key === 'weight' ? (
          <>
            <Text style={styles.q}>Your weight</Text>
            <Field label="Current weight" unit="kg" value={d.weight} onChange={(v) => set('weight', v)} bad={d.weight !== '' && weightKg == null} />
            {maintain ? null : (
              <>
                <Field label="Goal weight (optional)" unit="kg" value={d.goalKg} onChange={(v) => set('goalKg', v)} bad={goalKg === undefined || wrongWay || tooLow} />
                {alreadyLow || tooLow ? (
                  <Text style={styles.warn}>
                    {alreadyLow
                      ? 'You’re already at the light end of healthy for your height. Go back and pick maintain or gain.'
                      : `Under ${fmtKg(low)} kg is underweight for your height. Pick that or more.`}
                  </Text>
                ) : wrongWay ? (
                  <Text style={styles.warn}>
                    {d.aim === 'lose' ? 'To lose weight, the goal has to be below your weight now.' : 'To gain weight, the goal has to be above your weight now.'}
                  </Text>
                ) : null}
              </>
            )}
          </>
        ) : null}

        {key === 'result' && n ? (
          <>
            <Text style={styles.q}>Your daily goal</Text>
            <View style={styles.result}>
              <Text style={styles.big}>{fmt(n.kcal)}</Text>
              <Text style={styles.bigUnit}>kcal a day</Text>
            </View>
            <Text style={styles.sub}>
              {`You burn about ${fmt(n.maintenance)} kcal a day before workouts. `}
              {n.weekly
                ? `Eating ${fmt(Math.abs(n.kcal - n.maintenance))} kcal ${n.kcal < n.maintenance ? 'less' : 'more'} than that is about ${Math.abs(n.weekly)} kg a week.`
                : 'Eating that keeps your weight steady.'}
              {n.weeks && goalKg != null ? ` You would reach ${fmtKg(goalKg)} kg around ${shortDate(dayKey(addDays(now, n.weeks * 7)))} (${n.weeks} weeks).` : ''}
            </Text>
            {n.floored ? (
              <Text style={styles.warn}>
                {`That pace would need fewer than ${fmt(n.min)} kcal a day, and that makes it hard to eat enough protein and nutrients. Your goal stays at ${fmt(n.min)}: you will lose a bit more slowly.`}
              </Text>
            ) : null}

            <Text style={styles.label}>Macros</Text>
            <View style={styles.row}>
              {SPLITS.map((s) => (
                <Pressable key={s.key} onPress={() => set('split', s.key)} accessibilityRole="radio" aria-checked={d.split === s.key} style={[styles.chip, styles.split, d.split === s.key && styles.chipOn]}>
                  <Text style={[styles.chipText, d.split === s.key && { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.macros}>
              {[
                ['Carbs', n.carbs, n.split.carbs, '#5CA8FF'],
                ['Protein', n.protein, n.split.protein, colors.accent2],
                ['Fat', n.fat, n.split.fat, '#FFC845'],
              ].map(([label, g, pct, color]) => (
                <View key={label} style={styles.macro} accessible accessibilityLabel={`${label}: ${g} grams, ${pct} percent`}>
                  <Text style={[styles.macroValue, { color }]}>{g} g</Text>
                  <Text style={styles.macroLabel}>
                    {label} · {pct}%
                  </Text>
                </View>
              ))}
            </View>
            {weightKg && n.protein / weightKg < 1.6 && d.aim !== 'maintain' ? (
              <Text style={styles.note}>💡 If you lift, aim for at least {Math.round(weightKg * 1.6)} g of protein (1.6 g per kg). “High protein” gets you closer.</Text>
            ) : null}
            <Button label="Start with this goal" onPress={finish} style={{ marginTop: 20 }} />
          </>
        ) : null}

        {['you', 'weight'].includes(key) ? (
          <Button label="Next" disabled={!canNext} onPress={() => setStep((s) => s + 1)} style={{ marginTop: 24 }} />
        ) : null}
      </SheetScroll>
      <KeyboardDoneBar />
    </View>
  );
}

function Option({ on, onPress, title, hint }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" aria-checked={on} style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && { opacity: 0.8 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.optionTitle}>{title}</Text>
        {hint ? <Text style={styles.optionHint}>{hint}</Text> : null}
      </View>
      <Ionicons name={on ? 'checkmark-circle' : 'chevron-forward'} size={22} color={on ? colors.accentText : colors.muted} />
    </Pressable>
  );
}

function Field({ label, unit, value, onChange, bad }) {
  return (
    <View style={{ marginTop: 16 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, bad && { borderColor: colors.danger }]}>
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          inputAccessoryViewID={KEYBOARD_DONE}
          accessibilityLabel={`${label} in ${unit}`}
          placeholder="–"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={6}
        />
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { backgroundColor: colors.bg, paddingBottom: 8 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  side: { width: 70, minHeight: MIN_TAP, justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  cancel: { color: colors.accentText, fontSize: 17 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', paddingTop: 12 },
  dot: { width: 22, height: 4, borderRadius: 2, backgroundColor: colors.border },
  body: { padding: 20, paddingBottom: 60 },
  q: { color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 8 },
  sub: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, marginTop: 12, minHeight: 60 },
  optionOn: { borderColor: colors.accentText },
  optionTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  optionHint: { color: colors.muted, fontSize: 13, marginTop: 3, lineHeight: 18 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', marginTop: 18, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 14, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  split: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  chipText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 },
  input: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '700', minHeight: 52 },
  unit: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  warn: { color: colors.fire, fontSize: 13, lineHeight: 19, marginTop: 10 },
  note: { color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 12 },
  result: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 12 },
  big: { color: colors.text, fontSize: 48, fontWeight: '800', letterSpacing: 0, ...numBold },
  bigUnit: { color: colors.muted, fontSize: 17, fontWeight: '700' },
  macros: { flexDirection: 'row', gap: 8, marginTop: 12 },
  macro: { flex: 1, backgroundColor: colors.card, borderRadius: 12, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  macroValue: { fontSize: 18, fontWeight: '800' },
  macroLabel: { color: colors.muted, fontSize: 12, marginTop: 2 },
}));
