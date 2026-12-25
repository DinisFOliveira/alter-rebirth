import React, { useRef, useState } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Button, Card, KeyboardDoneBar, PageSheet } from './components';
import { parseDay } from './dates';
import { everyOf } from './costDays';
import { goalOf, goalText } from './habitGoals';
import { useNow } from './now';
import { followsPlan } from './nutrition';
import { PHASE_INFO, isCustomPlan, planDays, planPhases, shortDate } from './plan';
import { looksLikePlan, planPrompt, readPlan } from './planImport';
import { fmt, fmtKg } from './planUi';
import { pdfToText } from './pdfText';
import { programStatus } from './program';
import { everyText } from './habitWeek';
import { dayKey, useStore } from './store';
import { SheetScroll, SheetTitle } from './sheets';
import { accentStyles, colors, MIN_TAP, pixel, pixelBold } from './theme';
import { eur } from './money';
import { libraryProgram } from './programs';

const STEPS = [
  ['1', 'Send the prompt to an AI', 'Copy it below and paste it in a new chat: ChatGPT, Claude, Gemini or another.'],
  ['2', 'Answer its questions', 'About 8 short rounds: goal, body, daily life, training, food, habits, money and your alter. It estimates what you don’t know, then makes a PDF.'],
  ['3', 'Import the plan', 'Pick the PDF here, or paste the plan code it also gives you in the chat.'],
];

/** A date with the year when it isn't this year: "4 Jan 2027". */
function dateLabel(key) {
  const d = parseDay(key);
  return d.getFullYear() === new Date().getFullYear()
    ? shortDate(key)
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Confirm on the phone, confirm() in the browser (where Alert does nothing). */
function ask(title, text, okLabel, onOk) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${text}`)) onOk();
    return;
  }
  Alert.alert(title, text, [
    { text: 'Cancel', style: 'cancel' },
    { text: okLabel, onPress: onOk },
  ]);
}

const isPdf = (bytes) => {
  const head = String.fromCharCode(...bytes.subarray(0, 1024));
  return head.includes('%PDF');
};

/**
 * Settings → Your plan: how a plan of your own works, the prompt for the AI, and importing what it
 * makes (the PDF, or the code pasted), checked and shown before it replaces the current plan.
 */
export default function PlanSetupSheet({ visible, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose}>
      <SetupBody onClose={onClose} />
    </PageSheet>
  );
}

function SetupBody({ onClose }) {
  const { state, applyPlan, undoPlan, backToYearPlan } = useStore();
  const today = dayKey(useNow());
  const scroller = useRef(null);
  const scrollToPreview = useRef(false);
  const [prompt] = useState(() => planPrompt(today));
  const [showPrompt, setShowPrompt] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setErrorText] = useState(null);
  const [tell, setTell] = useState(null); // what to ask the AI when its code can't be used
  const [told, setTold] = useState(false);
  const setError = (text, ask = null) => {
    setErrorText(text);
    setTell(ask);
    setTold(false);
  };
  const [found, setFound] = useState(null); // { plan, warnings }
  const [startToday, setStartToday] = useState(false);
  const [applied, setApplied] = useState(false);
  const custom = isCustomPlan(state.plan);
  const follows = custom || followsPlan(state); // the year plan is only yours once you pick it
  const run = programStatus(state, today);
  const canUndo = state.planUndo?.day === today;

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(prompt);
      setCopied(true);
    } catch {
      setShowPrompt(true);
      setError('Couldn’t copy. Select the prompt below and copy it.');
    }
  };
  const copyTell = async () => {
    try {
      await Clipboard.setStringAsync(tell);
      setTold(true);
    } catch {
      Share.share({ message: tell }).catch(() => {});
    }
  };
  const share = () => Share.share({ message: prompt }).catch(() => setShowPrompt(true));

  const readText = (text, source) => {
    const r = readPlan(text, { today, current: state.plan });
    if (r.error) {
      setFound(null);
      setError(source === 'pdf' && r.missing ? 'Couldn’t find the plan code in this PDF. Ask the AI for the plan code in the chat, copy it, then tap Paste the code.' : r.error, r.tell);
      return;
    }
    setError(null);
    setStartToday(false);
    setApplied(false);
    scrollToPreview.current = true;
    setFound(r);
  };

  const importFile = async () => {
    setError(null);
    let result;
    try {
      result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'text/plain', 'application/json'], copyToCacheDirectory: true });
    } catch {
      setError('Couldn’t open your files.');
      return;
    }
    if (result.canceled) return;
    const asset = result.assets[0];
    setBusy(true);
    // Let "Reading…" show before the work starts.
    await new Promise((r) => setTimeout(r, 50));
    try {
      const web = Platform.OS === 'web' && asset.file;
      const bytes = web ? new Uint8Array(await asset.file.arrayBuffer()) : await new File(asset.uri).bytes();
      if (bytes.length > 25 * 1024 * 1024) throw new Error('too big');
      if (isPdf(bytes)) readText(pdfToText(bytes), 'pdf');
      else readText(web ? await asset.file.text() : await new File(asset.uri).text(), 'file');
    } catch (e) {
      setFound(null);
      setError(
        e?.message === 'encrypted'
          ? 'This PDF is locked. Paste the plan code from the chat instead.'
          : 'Couldn’t read this file. Paste the plan code from the chat instead.'
      );
    } finally {
      setBusy(false);
    }
  };

  const pasteCode = async () => {
    setError(null);
    let text = '';
    try {
      text = await Clipboard.getStringAsync();
    } catch {
      text = '';
    }
    if (text && looksLikePlan(text)) {
      readText(text, 'paste');
      return;
    }
    setPasting(true);
    setError(
      text
        ? 'What you copied has no plan code. Copy the code block from the AI’s answer, or paste it below.'
        : 'Nothing copied yet. Copy the code block from the AI’s answer, or paste it below.'
    );
  };

  const apply = () => {
    const plan = startToday ? { ...found.plan, start: today } : found.plan;
    ask(
      'Use this plan?',
      `${follows ? `"${plan.name}" replaces your ${custom ? 'current plan' : 'year plan'}. ` : ''}Calories, training and core habits follow it from today. Your history and XP stay. You can undo it today.`,
      'Use this plan',
      () => {
        applyPlan(plan);
        setFound(null);
        setDraft('');
        setPasting(false);
        setApplied(true);
        scroller.current?.scrollTo({ y: 0, animated: true });
      }
    );
  };

  const leave = () =>
    ask('Back to the year plan?', 'Build from September, cut until 31 May, maintain over the summer. Your habits and quits stay.', 'Use the year plan', () => {
      backToYearPlan();
      setApplied(false);
    });

  return (
    <View style={styles.screen}>
      <SheetScroll
        ref={scroller}
        header={<SheetTitle onClose={onClose}>Your plan</SheetTitle>}
        headerStyle={{ backgroundColor: colors.bg }}
        contentStyle={styles.body}
        keyboardDismissMode="on-drag"
      >
        <Text style={styles.section}>NOW</Text>
        <Card>
          {custom ? (
            <>
              <Text style={styles.planName}>{state.plan.name}</Text>
              <Text style={styles.small}>
                {planDays(state.plan)} days · {state.plan.phases.length} {state.plan.phases.length === 1 ? 'phase' : 'phases'} ·{' '}
                {dateLabel(state.plan.firstStart)} → {dateLabel(planPhases(state.plan).pop().until)}
              </Text>
            </>
          ) : !follows ? (
            <>
              <Text style={styles.planName}>No plan yet</Text>
              <Text style={styles.small}>Make one with an AI below. Or pick the year plan the app comes with, in Train › Food.</Text>
            </>
          ) : (
            <>
              <Text style={styles.planName}>Year plan</Text>
              <Text style={styles.small}>The plan the app comes with: build from September, cut until 31 May, maintain over the summer.</Text>
            </>
          )}
          {follows ? (
            <Text style={[styles.status, { color: run.phase.color }]}>
              {run.pending
                ? `Starts in ${run.startsIn} ${run.startsIn === 1 ? 'day' : 'days'}`
                : run.after
                  ? 'Complete · calories stay at maintenance'
                  : `${run.phase.name} · day ${run.day} of ${run.totalDays}`}
            </Text>
          ) : null}
          {applied ? <Text style={styles.ok}>✓ Your plan is on. Today and Train follow it now.</Text> : null}
          {canUndo || custom ? (
            <View style={styles.links}>
              {canUndo ? (
                <Pressable onPress={() => { undoPlan(); setApplied(false); }} accessibilityRole="button" style={styles.linkRow} hitSlop={4}>
                  <Text style={styles.link}>Undo the import</Text>
                </Pressable>
              ) : null}
              {custom && !canUndo ? (
                <Pressable onPress={leave} accessibilityRole="button" style={styles.linkRow} hitSlop={4}>
                  <Text style={styles.linkMuted}>Back to the year plan</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </Card>

        <Text style={styles.section}>HOW IT WORKS</Text>
        <Card>
          <Text style={styles.lead}>
            The app can follow a plan made for you: any length, with your own phases, calories, training program and starting
            weights, sleep times, habits, what you want to quit, and your money: a budget, fixed costs and savings goals.
          </Text>
          {STEPS.map(([n, title, text]) => (
            <View key={n} style={styles.step}>
              <View style={styles.stepNum}>
                <Text style={styles.stepNumText}>{n}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{title}</Text>
                <Text style={styles.small}>{text}</Text>
              </View>
            </View>
          ))}
          <Text style={[styles.small, { marginTop: 12 }]}>
            Then the app adapts: calories, macros and phases in Train › Food, your program and first weights on Train, reminder
            times, the core habits that make a perfect day, your quit timers, and what is safe to spend on Money.
          </Text>
        </Card>

        <Text style={styles.section}>THE PROMPT</Text>
        <Card>
          <View style={styles.buttons}>
            <Button label={copied ? '✓ Copied' : 'Copy the prompt'} onPress={copy} style={{ flex: 1 }} />
            <Button label="Share…" outline color={colors.accentText} onPress={share} style={{ flex: 1 }} />
          </View>
          <Text style={[styles.small, { marginTop: 10 }]}>
            {copied ? 'Now paste it in a new chat with the AI.' : 'Share sends it straight to the AI app, if you have it.'}
          </Text>
          <Pressable onPress={() => setShowPrompt((v) => !v)} accessibilityRole="button" aria-expanded={showPrompt} style={styles.linkRow} hitSlop={4}>
            <Text style={styles.link}>{showPrompt ? 'Hide the prompt' : 'Show the prompt'}</Text>
          </Pressable>
          {showPrompt ? (
            <Text selectable style={styles.prompt}>
              {prompt}
            </Text>
          ) : null}
        </Card>

        <Text style={styles.section}>IMPORT YOUR PLAN</Text>
        <Card>
          <Button label={busy ? 'Reading the PDF…' : 'Import the PDF'} onPress={importFile} disabled={busy} />
          <Button label="Paste the code" outline color={colors.accentText} onPress={pasteCode} style={{ marginTop: 10 }} />
          {pasting ? (
            <>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                placeholder={'{ "app": "alter-rebirth-plan", … }'}
                placeholderTextColor={colors.muted}
                accessibilityLabel="Plan code"
                style={styles.codeInput}
              />
              <Button label="Read the code" disabled={!draft.trim()} onPress={() => readText(draft, 'paste')} style={{ marginTop: 10 }} />
            </>
          ) : (
            <Pressable onPress={() => setPasting(true)} accessibilityRole="button" style={styles.linkRow} hitSlop={4}>
              <Text style={styles.link}>Paste it by hand</Text>
            </Pressable>
          )}
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          {tell ? <Button label={told ? '✓ Copied. Paste it in the chat' : 'Copy what to tell the AI'} outline color={colors.accentText} onPress={copyTell} style={{ marginTop: 10 }} /> : null}
        </Card>

        {found ? (
          <PlanPreview
            key={found.plan.phases.length}
            found={found}
            today={today}
            startToday={startToday}
            setStartToday={setStartToday}
            onApply={apply}
            onLayout={(e) => {
              if (!scrollToPreview.current) return;
              scrollToPreview.current = false;
              scroller.current?.scrollTo({ y: e.nativeEvent.layout.y - 8, animated: true });
            }}
          />
        ) : null}
      </SheetScroll>
      <KeyboardDoneBar />
    </View>
  );
}

function Line({ label, children }) {
  return (
    <View style={styles.line} accessible accessibilityLabel={`${label}: ${children}`}>
      <Text style={styles.lineLabel}>{label}</Text>
      <Text style={styles.lineValue}>{children}</Text>
    </View>
  );
}

const FEW_PHASES = 6; // more than this fold, or what was changed and the button are screens away

/** What a phase asks of you: "2,200 kcal a day · 180 g protein · about -0.4 kg a week". */
function phaseAsks({ key, entry }, body) {
  const rate = (entry.rate[0] + entry.rate[1]) / 2;
  return [
    `${fmt(body.maintenance + entry.kcal)} kcal a day`,
    body.weightKg != null ? `${fmt(entry.protein * body.weightKg)} g protein` : `${entry.protein} g protein per kg`,
    key === 'maintain' ? 'weight stays' : `about ${rate > 0 ? '+' : ''}${rate.toFixed(1)} kg a week`,
  ].join(' · ');
}

/** The plan as the app will use it, with what was changed to make it safe, before you apply it. */
function PlanPreview({ found, today, startToday, setStartToday, onApply, onLayout }) {
  const p = found.plan;
  const start = startToday ? today : p.start;
  const phases = planPhases({ firstStart: start, phases: p.phases });
  const end = phases[phases.length - 1].until;
  const [allPhases, setAllPhases] = useState(phases.length <= FEW_PHASES);
  const b = p.body;
  const you = [
    b.sex === 'female' ? 'Female' : b.sex === 'male' ? 'Male' : null,
    b.age != null ? `${b.age} years` : null,
    b.heightCm != null ? `${b.heightCm} cm` : null,
    b.weightKg != null ? `${fmtKg(b.weightKg)} kg` : null,
    b.fatPct != null ? `${b.fatPct}% fat${b.goalFatPct != null ? ` → ${b.goalFatPct}%` : ''}` : null,
  ].filter(Boolean);
  const core = p.habits.filter((h) => h.core);

  return (
    <View onLayout={onLayout}>
      <Text style={styles.section}>CHECK IT</Text>
      <Card style={{ borderColor: colors.accentText }}>
        <Text style={styles.planName}>{p.name}</Text>
        <Text style={styles.small}>
          {p.totalDays} days · {dateLabel(start)} → {dateLabel(end)}
        </Text>
        {p.start !== today ? (
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="When it starts">
            {[
              [false, `Start ${dateLabel(p.start)}`],
              [true, 'Start today'],
            ].map(([v, label]) => {
              const on = startToday === v;
              return (
                <Pressable
                  key={label}
                  onPress={() => setStartToday(v)}
                  accessibilityRole="radio"
                  aria-checked={on}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={[styles.chipText, on && { color: colors.text }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {found.warnings.length ? (
          <View style={styles.warnings}>
            <Text style={styles.warnTitle}>Changed to fit the app</Text>
            {found.warnings.map((w) => (
              <Text key={w} style={styles.warnText}>
                • {w}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={styles.divider} />
        {(allPhases ? phases : phases.slice(0, FEW_PHASES)).map((ph) => {
          const info = PHASE_INFO[ph.key];
          return (
            <View key={ph.index} style={styles.phaseRow}>
              <View style={[styles.dot, { backgroundColor: info.color }]} />
              <View style={{ flex: 1 }}>
                <View style={styles.phaseTop}>
                  <Text style={[styles.phaseName, { color: info.color }]}>
                    {ph.index + 1}. {info.name} · {ph.entry.days} days
                  </Text>
                  <Text style={styles.phaseMeta}>
                    {shortDate(ph.since)} → {shortDate(ph.until)}
                  </Text>
                </View>
                <Text style={styles.phaseMeta}>{phaseAsks(ph, b)}</Text>
              </View>
            </View>
          );
        })}
        {allPhases ? null : (
          <Pressable onPress={() => setAllPhases(true)} accessibilityRole="button" style={styles.linkRow}>
            <Text style={styles.link}>Show all {phases.length} phases</Text>
          </Pressable>
        )}

        <View style={styles.divider} />
        {you.length ? <Line label="You">{you.join(' · ')}</Line> : null}
        <Line label="Maintenance">{`${fmt(b.maintenance)} kcal a day${b.maintenanceEstimated ? ' (estimate)' : ''}`}</Line>
        <Line label="Training">
          {`${p.training.daysPerWeek ? `${p.training.daysPerWeek} ${p.training.daysPerWeek === 1 ? 'workout' : 'workouts'} a week` : 'No gym days'} · ${
            p.training.custom ? `${p.training.custom.name} (${p.training.custom.days.map((d) => d.name).join(', ')})` : libraryProgram(p.training.program)?.name
          }${p.training.time ? ` · at ${p.training.time}` : ''}`}
        </Line>
        {p.training.lifts.length ? (
          <Line label="Your lifts">{p.training.lifts.map((l) => `${l.name} ${l.kg > 0 ? `${l.kg} kg × ` : ''}${l.reps}`).join(' · ')}</Line>
        ) : null}
        {p.sleep ? <Line label="Sleep">{[p.sleep.wake ? `Up at ${p.sleep.wake}` : null, p.sleep.bed ? `bed at ${p.sleep.bed}` : null].filter(Boolean).join(', ')} · reminders follow</Line> : null}
        {p.money ? (
          <Line label="Money">
            {[
              p.money.budget ? `Budget ${eur(p.money.budget)}` : null,
              p.money.income ? `income ${eur(p.money.income)}` : null,
              p.money.gymMonthly ? `gym ${eur(p.money.gymMonthly)}/month` : null,
              ...p.money.fixed.map((f) => `${f.name} ${eur(f.amount)} ${everyOf(f) === 'month' ? `on day ${f.dayOfMonth}` : `every ${everyOf(f)}`}`),
              ...p.money.goals.map((g) => `🎯 ${g.name} ${eur(g.target)}`),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Line>
        ) : null}
        {p.alterName ? <Line label="Your alter">{p.alterName}</Line> : null}
        {p.habits.length ? (
          <View style={styles.line}>
            <Text style={styles.lineLabel}>Habits</Text>
            <View style={styles.habitWrap}>
              {p.habits.map((h) => (
                <View
                  key={h.name}
                  style={[styles.habit, h.core && styles.habitCore]}
                  accessible
                  accessibilityLabel={`${h.name}${h.core ? ', core habit' : ''}${h.per === 'week' ? `, ${everyText(h.times || 1).toLowerCase()}` : ''}`}
                >
                  <Text style={styles.habitText}>
                    {h.emoji} {h.name}
                    {h.goal || h.minutes ? ` · ${goalText(goalOf({}, h))}` : ''}
                    {h.per === 'week' ? ` · ${everyText(h.times || 1).toLowerCase()}` : ''}
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.small}>
              {core.length
                ? `Core (highlighted): doing ${core.length === 1 ? 'it' : `all ${core.length}`} makes a perfect day.`
                : 'No core habits: your current ones stay.'}
            </Text>
          </View>
        ) : null}
        {p.quits.length ? <Line label="Quitting">{p.quits.map((q) => (q.since ? `${q.name} (since ${shortDate(q.since)})` : q.name)).join(' · ')}</Line> : null}

        <Text style={[styles.small, { marginTop: 12 }]}>
          Calories, macros and your training program switch to this plan, and reminders move to your times. New habits and quits are
          added; your current ones, your logged workouts, your history and your XP stay.
        </Text>
        <Button label="Use this plan" onPress={onApply} style={{ marginTop: 14 }} />
      </Card>
    </View>
  );
}

const styles = accentStyles(() => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: 20, paddingBottom: 48 },
  section: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.2, marginTop: 8, marginBottom: 8, ...pixel },
  planName: { color: colors.text, fontSize: 20, ...pixelBold },
  status: { fontSize: 14, fontWeight: '700', marginTop: 8 },
  ok: { color: colors.accent2, fontSize: 14, fontWeight: '600', marginTop: 10, lineHeight: 20 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, marginTop: 2 },
  lead: { color: colors.text, fontSize: 15, lineHeight: 21 },
  step: { flexDirection: 'row', gap: 12, marginTop: 14 },
  stepNum: { width: 26, height: 26, borderRadius: 8, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: colors.accentText, fontSize: 14, ...pixelBold },
  stepTitle: { color: colors.text, fontSize: 15, fontWeight: '700', marginBottom: 2 },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  buttons: { flexDirection: 'row', gap: 10 },
  linkRow: { minHeight: MIN_TAP, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
  linkMuted: { color: colors.muted, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  prompt: {
    color: colors.text,
    fontSize: 12.5,
    lineHeight: 18,
    backgroundColor: colors.cardAlt,
    borderRadius: 10,
    padding: 12,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
  codeInput: {
    backgroundColor: colors.cardAlt,
    color: colors.text,
    borderRadius: 12,
    padding: 12,
    paddingTop: 12,
    fontSize: 13,
    minHeight: 140,
    maxHeight: 280,
    marginTop: 10,
    textAlignVertical: 'top',
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
  },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20, marginTop: 10 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  phaseRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 5 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  phaseTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 8 },
  phaseName: { fontSize: 15, fontWeight: '800' },
  phaseMeta: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 1 },
  line: { paddingVertical: 5 },
  lineLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 2 },
  lineValue: { color: colors.text, fontSize: 14, lineHeight: 20 },
  habitWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, marginBottom: 6 },
  habit: { borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, paddingVertical: 6, paddingHorizontal: 10 },
  habitCore: { borderColor: colors.accentText, backgroundColor: colors.accentSoft },
  habitText: { color: colors.text, fontSize: 13 },
  warnings: { marginTop: 12, backgroundColor: '#2A2112', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#6B4E1F' },
  warnTitle: { color: colors.fire, fontSize: 13, fontWeight: '800', marginBottom: 4 },
  warnText: { color: colors.text, fontSize: 13, lineHeight: 19 },
}));
