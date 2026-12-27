import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import HabitIcon from './HabitIcon';
import { Button } from './components';
import { dayKey } from './dates';
import { presetFor } from './habitPresets';
import { canDo, doneCount, doneId, findTips, isDone, LEAVE, noneDone, ownPages, TIPS, tipsIndex, tipsKey, tipsOf, tipsPage } from './habitTips';
import { useNow } from './now';
import { shortDate } from './plan';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, pixel } from './theme';
import { tipChange } from './tipChange';
import { forYou } from './tipsForYou';
import { LONGEST, tipsIn } from './tipsPaste';
import { showToast } from './toast';

/** What each part of a page looks like. */
const LOOK = {
  Morning: { icon: 'sunny', color: colors.gold },
  Night: { icon: 'moon', color: '#B57CFF' },
  'The basics': { icon: 'star', color: colors.accent2 },
  'Going further': { icon: 'arrow-up', color: '#5CA8FF' },
  'For your skin': { icon: 'water', color: '#5CA8FF' },
  'What to own': { icon: 'shirt', color: '#5CA8FF' },
  'Your face shape': { icon: 'person', color: colors.gold },
  'At the barber': { icon: 'cut', color: colors.accent2 },
  'Every morning': { icon: 'sunny', color: colors.gold },
  'This week': { icon: 'flash', color: colors.gold },
  'In two months': { icon: 'leaf', color: colors.accent2 },
  'In a year': { icon: 'trending-up', color: '#5CA8FF' },
  [LEAVE]: { icon: 'close', color: colors.danger },
};
const YOURS = { icon: 'bookmark', color: colors.fire };
/** On a tip that is only good to know. */
const FACT = { icon: 'bulb-outline', color: colors.muted };
const NUMBERS = { icon: 'stats-chart', color: '#B57CFF' };

/** How to get the most out of a habit, and what you found out yourself. {} opens the list of every page, null keeps it closed. */
export default function TipsSheet({ habit, onClose }) {
  return (
    <PageSheet visible={!!habit} onClose={onClose}>
      {habit ? <Body name={habit.name} onClose={onClose} /> : null}
    </PageSheet>
  );
}

function Body({ name, onClose }) {
  // Where you are: the habit you held, the list of all of them, or one picked there.
  const [at, setAt] = useState(name ? { name } : { list: true });
  const [asked, setAsked] = useState(''); // here, so coming back from a page finds the search as it was
  const back = at.list ? name && (() => setAt({ name })) : at.from ? () => setAt({ list: true }) : undefined;
  return (
    <SheetScroll
      key={at.list ? 'list' : at.name}
      header={
        <SheetTitle onClose={onClose} onBack={back}>
          {at.list ? 'All tips' : tipsPage(at.name) || at.name}
        </SheetTitle>
      }
      headerStyle={{ backgroundColor: colors.bg }}
      contentStyle={styles.body}
    >
      {at.list ? <Index asked={asked} onAsk={setAsked} onPick={(page) => setAt({ name: page, from: 'list' })} /> : <Page name={at.name} onAll={at.from ? null : () => setAt({ list: true })} />}
    </SheetScroll>
  );
}

function Page({ name, onAll }) {
  const { state, addHabits, saveTip, tickTip } = useStore();
  const [edit, setEdit] = useState(null); // the one of yours being written: { id?, name, text, part? }
  const today = dayKey(useNow());
  const key = tipsKey(name);
  const page = TIPS[tipsPage(name)];
  const parts = page ? page.parts.map(([title]) => title) : [];
  // Yours go under the part you chose, and the others in one of their own.
  const mine = tipsOf(state, key);
  const rest = mine.filter((t) => !parts.includes(t.part));
  const preset = page && !state.habits.some((h) => tipsPage(h.name) === key) ? presetFor(key) : null;
  const numbers = forYou(state, key, today);
  // One you change is changed where it is; a new one is written next to the button that asked for it.
  const editor = edit ? <Editor key={edit.id ?? 'new'} at={key} tip={edit} parts={parts} onDone={() => setEdit(null)} /> : null;
  const editorIn = (title) => (edit?.id && (parts.includes(edit.part) ? edit.part : null) === title ? editor : null);
  // A tip you can tick has `onTick`, and one of yours `own`.
  const tick = (job) => () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    job();
  };
  const change = (id) => tipChange(state, key, id, today);
  // A tap by mistake must not cost the day you started, which is what the change is counted from.
  const back = (since, undo) => (since && since < today ? showToast('Unticked', { label: 'Undo', onPress: undo }) : undefined);
  const flipMine = (t) => () => {
    saveTip(key, { ...t, done: !t.done, since: null });
    if (t.done) back(t.since, () => saveTip(key, t));
  };
  const flip = (id) => () => {
    const since = state.tipsSince?.[key]?.[id];
    tickTip(key, id);
    if (since) back(since, () => tickTip(key, id, since));
  };
  const row = (t) => ({ name: t.name, text: t.text, own: t, done: !!t.done, change: t.done ? change(t.id) : null, onTick: canDo(t.part) ? tick(flipMine(t)) : null });
  const given = (part) => ([what, text, info]) => ({ name: what, text, done: isDone(state, key, part, what), change: isDone(state, key, part, what) ? change(doneId(part, what)) : null, onTick: canDo(part, info) ? tick(flip(doneId(part, what))) : null });
  return (
    <>
      {page && noneDone(state) ? <Text style={styles.hint}>Tap what you already do.</Text> : null}
      {numbers.length ? <Part title="For you" look={NUMBERS} tips={numbers.map(([what, text]) => ({ name: what, text }))} mark={NUMBERS} /> : null}
      {page
        ? page.parts.map(([title, tips]) => (
            <Part key={title} title={title} look={LOOK[title]} mark={title === LEAVE ? LOOK[LEAVE] : FACT} tips={[...tips.map(given(title)), ...mine.filter((t) => t.part === title).map(row)]} onPick={setEdit} hidden={edit?.id} editor={editorIn(title)} />
          ))
        : null}

      {rest.length ? (
        <Part title="Yours" look={YOURS} tips={rest.map(row)} onPick={setEdit} hidden={edit?.id} editor={editorIn(null)} />
      ) : page || edit ? null : (
        <Text style={styles.empty}>Nothing here yet. Keep what you find out about it.</Text>
      )}
      {edit ? (edit.id ? null : editor) : <Button label="＋ Add your own" outline color={colors.accentText} onPress={() => setEdit({ name: '', text: '' })} style={{ marginTop: 2 }} />}

      {preset && !edit ? (
        <Button
          label="Make it a habit"
          onPress={() => {
            const [habit, emoji, stat, o] = preset;
            addHabits([{ name: habit, emoji, stat, per: o?.per }]);
            showToast(`${emoji} ${habit} is on your list`);
          }}
          style={{ marginTop: 10 }}
        />
      ) : null}

      {page ? <Text style={styles.from}>Based on: {page.from}. Not medical advice.</Text> : null}
      {onAll ? (
        <Pressable onPress={onAll} accessibilityRole="button" style={({ pressed }) => [styles.all, pressed && { opacity: 0.6 }]}>
          <Text style={styles.allText}>All tips</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.accentText} />
        </Pressable>
      ) : null}
    </>
  );
}

/** `mark`: what goes in the place of the circle where there is nothing to tick. */
function Part({ title, look, mark, tips, onPick, hidden, editor = null }) {
  const shown = tips.filter(({ own }) => !hidden || own?.id !== hidden);
  if (!shown.length) return editor;
  return (
    <>
      <View style={styles.title}>
        <Ionicons name={look.icon} size={15} color={look.color} />
        <Text style={styles.titleText} accessibilityRole="header">
          {title.toUpperCase()}
        </Text>
      </View>
      <View style={styles.list}>
        {shown.map((tip, i) => (
          <Tip key={tip.own?.id ?? tip.name} tip={tip} color={look.color} mark={mark} first={i === 0} onPick={onPick} />
        ))}
      </View>
      {editor}
    </>
  );
}

const changeText = ({ before, after, unit, turn }) => (turn ? `${before} → ${after} ${unit}` : `still ${after} ${unit}`);

/** Tapping one ticks it. On one of yours only the circle does, and the rest opens it. */
function Tip({ tip: { name, text, own, done, change, onTick }, color, mark, first, onPick }) {
  const words = (
    <View style={{ flex: 1 }}>
      <Text style={[styles.name, done && styles.did]}>{name}</Text>
      {text ? <Text style={[styles.text, done && styles.did]}>{text}</Text> : null}
      {change ? (
        <Text style={styles.since}>
          Since {shortDate(change.since)}
          {change.unit ? <Text style={change.turn > 0 && styles.better}>{` · ${changeText(change)}`}</Text> : null}
        </Text>
      ) : null}
    </View>
  );
  const circle = onTick ? <Circle done={done} color={color} /> : <Mark look={mark} />;
  const line = [styles.row, !first && styles.line];
  const spoken = `${name}. ${text}${change ? ` Since ${shortDate(change.since)}${change.unit ? `: ${changeText(change)}` : ''}` : ''}`;
  if (own) {
    return (
      <View style={line}>
        {onTick ? (
          <Pressable onPress={onTick} hitSlop={12} accessibilityRole="checkbox" aria-checked={done} accessibilityLabel={`I do this: ${name}`} style={({ pressed }) => pressed && { opacity: 0.6 }}>
            {circle}
          </Pressable>
        ) : (
          circle
        )}
        <Pressable onPress={() => onPick(own)} accessibilityRole="button" accessibilityLabel={spoken} accessibilityHint="Opens it to change it" style={({ pressed }) => [styles.mine, pressed && { opacity: 0.6 }]}>
          {words}
          <Ionicons name={YOURS.icon} size={14} color={YOURS.color} style={{ marginTop: 4 }} />
        </Pressable>
      </View>
    );
  }
  if (!onTick) {
    return (
      <View style={line} accessible accessibilityLabel={spoken}>
        {circle}
        {words}
      </View>
    );
  }
  return (
    <Pressable onPress={onTick} accessibilityRole="checkbox" aria-checked={done} accessibilityLabel={spoken} style={({ pressed }) => [line, pressed && { opacity: 0.6 }]}>
      {circle}
      {words}
    </Pressable>
  );
}

function Circle({ done, color }) {
  return (
    <View style={[styles.circle, { borderColor: done ? color : `${color}80` }, done && { backgroundColor: color }]}>
      {done ? <Ionicons name="checkmark" size={15} color={colors.bg} /> : null}
    </View>
  );
}

function Mark({ look }) {
  return (
    <View style={[styles.mark, { backgroundColor: `${look.color}24` }]}>
      <Ionicons name={look.icon} size={14} color={look.color} />
    </View>
  );
}

function Editor({ at, tip, parts, onDone }) {
  const { saveTip, deleteTip } = useStore();
  const [name, setName] = useState(tip.name);
  const [text, setText] = useState(tip.text);
  const [part, setPart] = useState(parts.includes(tip.part) ? tip.part : null);
  // A whole list copied from somewhere is as many tips.
  const list = tip.id || name.trim() ? null : tipsIn(text, parts);
  // The box on top is the one you are in when it opens: a list pasted there belongs in the other.
  const write = (now) => {
    const pasted = now.trim();
    if (!tip.id && (pasted.includes('\n') || (pasted.length > LONGEST.name && now.length > name.length + 1))) {
      setName('');
      setText([pasted, text].filter(Boolean).join('\n'));
    } else setName(now.replace(/\s*\n\s*/g, ' ').slice(0, LONGEST.name));
  };
  const save = () => {
    for (const one of list || [{ name: name.trim(), text: text.trim() }]) saveTip(at, { ...tip, ...one, part: one.part ?? part });
    onDone();
  };
  const remove = () => {
    deleteTip(at, tip.id);
    onDone();
    showToast('Deleted', { label: 'Undo', onPress: () => saveTip(at, tip) });
  };
  return (
    <View style={[styles.list, styles.editor]}>
      <TextInput
        value={name}
        onChangeText={write}
        placeholder="What it is"
        placeholderTextColor={colors.muted}
        accessibilityLabel="What it is"
        style={[styles.input, styles.what]}
        autoFocus={!tip.id}
        multiline // or the lines of what you paste become one
        submitBehavior="blurAndSubmit"
        returnKeyType="next"
      />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={tip.id ? 'How to do it' : 'How to do it, or paste a whole list'}
        placeholderTextColor={colors.muted}
        accessibilityLabel="How to do it"
        style={[styles.input, styles.long]}
        maxLength={LONGEST.text}
        multiline
      />
      {parts.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.where} contentContainerStyle={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Where it goes">
          {[null, ...parts].map((p) => (
            <Pressable key={p ?? 'yours'} onPress={() => setPart(p)} accessibilityRole="radio" aria-checked={p === part} style={[styles.chip, p === part && styles.chipOn]}>
              <Text style={[styles.chipText, p === part && { color: colors.text }]}>{p ?? 'Yours'}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.buttons}>
        <Button label={tip.id ? 'Delete' : 'Cancel'} outline color={tip.id ? colors.danger : colors.muted} onPress={tip.id ? remove : onDone} style={{ flex: 1 }} />
        <Button label={list ? `Save ${list.length} tips` : 'Save'} disabled={!name.trim() && !list} onPress={save} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function Index({ asked, onAsk, onPick }) {
  const { state } = useStore();
  const found = asked.trim() ? findTips(state, asked) : null;
  const own = ownPages(state);
  return (
    <>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={asked}
          onChangeText={onAsk}
          placeholder="Search"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Search the tips"
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>
      {found ? (
        found.length ? <Pages list={found} onPick={onPick} /> : <Text style={styles.empty}>Nothing about that.</Text>
      ) : (
        [...(own.length ? [{ title: 'Yours', pages: own }] : []), ...tipsIndex()].map(({ title, pages }) => (
          <View key={title}>
            <Text style={styles.section} accessibilityRole="header">
              {title.toUpperCase()}
            </Text>
            <Pages list={pages.map((page) => ({ page }))} onPick={onPick} />
          </View>
        ))
      )}
    </>
  );
}

/** Pages to open. `tip`: what was found in it. */
function Pages({ list, onPick }) {
  const { state } = useStore();
  return (
    <View style={styles.list}>
      {list.map(({ page, tip }, i) => {
        const own = tipsOf(state, tipsKey(page)).length;
        const done = doneCount(state, tipsKey(page));
        const icon = TIPS[page] ? { name: page, emoji: TIPS[page].emoji, stat: presetFor(page)?.[2] ?? 'discipline' } : (state.habits.find((h) => h.name === page) ?? { name: page, stat: 'discipline' });
        return (
          <Pressable
            key={page}
            onPress={() => onPick(page)}
            accessibilityRole="button"
            accessibilityLabel={[page, tip, done && `you do ${done}`, own && `${own} of yours`].filter(Boolean).join(', ')}
            style={({ pressed }) => [styles.row, styles.pick, i > 0 && styles.line, pressed && { opacity: 0.6 }]}
          >
            <HabitIcon habit={icon} size={32} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{page}</Text>
              {tip ? <Text style={styles.found}>{tip}</Text> : null}
            </View>
            {own ? <Ionicons name={YOURS.icon} size={14} color={YOURS.color} /> : null}
            {done ? (
              <View style={styles.count}>
                <Ionicons name="checkmark-circle" size={16} color={colors.accent2} />
                <Text style={styles.countText}>{done}</Text>
              </View>
            ) : null}
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = accentStyles(() => ({
  body: { padding: 20, paddingTop: 14, paddingBottom: 60 },
  hint: { color: colors.muted, fontSize: 15, marginBottom: 8 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8, marginBottom: 8 },
  titleText: { color: colors.muted, fontSize: 13, letterSpacing: 1.2, ...pixel },
  section: { color: colors.muted, fontSize: 13, letterSpacing: 1.2, marginTop: 8, marginBottom: 8, ...pixel },
  list: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, paddingHorizontal: 14, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 13 },
  pick: { alignItems: 'center', paddingVertical: 8, minHeight: MIN_TAP + 6 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.cardAlt, minHeight: MIN_TAP, marginBottom: 10 },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 10 },
  found: { color: colors.muted, fontSize: 13, marginTop: 1 },
  mark: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  circle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  mine: { flex: 1, flexDirection: 'row', gap: 8 },
  did: { color: colors.muted },
  count: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  countText: { color: colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  text: { color: '#B9B9C8', fontSize: 15, lineHeight: 21, marginTop: 3 },
  since: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 4 },
  better: { color: colors.accent2, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 15, textAlign: 'center', marginVertical: 26 },
  editor: { paddingVertical: 14, gap: 10 },
  input: { color: colors.text, fontSize: 16, backgroundColor: colors.cardAlt, borderRadius: 12, paddingHorizontal: 14, minHeight: MIN_TAP + 2 },
  what: { fontWeight: '700', paddingTop: 13, paddingBottom: 13 },
  long: { minHeight: 96, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  where: { marginHorizontal: -14 },
  chips: { gap: 8, paddingHorizontal: 14 },
  chip: { minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  chipText: { color: colors.muted, fontSize: 14, fontWeight: '600' },
  buttons: { flexDirection: 'row', gap: 10 },
  from: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 16 },
  all: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, minHeight: MIN_TAP, marginTop: 6 },
  allText: { color: colors.accentText, fontSize: 16, fontWeight: '600' },
}));
