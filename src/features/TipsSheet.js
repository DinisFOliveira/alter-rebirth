import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HabitIcon from './HabitIcon';
import { Button } from './components';
import { presetFor } from './habitPresets';
import { LEAVE, TIPS, tipsIndex, tipsKey, tipsOf, tipsPage } from './habitTips';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, pixel } from './theme';
import { showToast } from './toast';

/** What each part of a page looks like. */
const LOOK = {
  Morning: { icon: 'sunny', color: colors.gold },
  Night: { icon: 'moon', color: '#B57CFF' },
  'The basics': { icon: 'checkmark', color: colors.accent2 },
  'Going further': { icon: 'arrow-up', color: '#5CA8FF' },
  [LEAVE]: { icon: 'close', color: colors.danger },
};
const YOURS = { icon: 'bookmark', color: colors.fire };

/** How to get the most out of a habit, and what you found out yourself. `habit` null keeps it closed. */
export default function TipsSheet({ habit, onClose }) {
  return (
    <PageSheet visible={!!habit} onClose={onClose}>
      {habit ? <Body name={habit.name} onClose={onClose} /> : null}
    </PageSheet>
  );
}

function Body({ name, onClose }) {
  // Where you are: the habit you held, the list of all of them, or one picked there.
  const [at, setAt] = useState({ name });
  const back = at.list ? () => setAt({ name }) : at.from ? () => setAt({ list: true }) : undefined;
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
      {at.list ? <Index onPick={(page) => setAt({ name: page, from: 'list' })} /> : <Page name={at.name} onAll={at.from ? null : () => setAt({ list: true })} />}
    </SheetScroll>
  );
}

function Page({ name, onAll }) {
  const { state } = useStore();
  const key = tipsKey(name);
  const page = TIPS[tipsPage(name)];
  const mine = tipsOf(state, key);
  const [edit, setEdit] = useState(null); // the one of yours being written: { id?, name, text }
  return (
    <>
      {page ? page.parts.map(([title, tips]) => <Part key={title} title={title} look={LOOK[title]} tips={tips} />) : null}

      {mine.length || edit ? (
        <Part title="Yours" look={YOURS} tips={mine.map((t) => [t.name, t.text, t])} onPick={(t) => setEdit(t)} hidden={edit?.id} />
      ) : page ? null : (
        <Text style={styles.empty}>Nothing here yet. Keep what you find out about it.</Text>
      )}
      {edit ? <Editor key={edit.id ?? 'new'} at={key} tip={edit} onDone={() => setEdit(null)} /> : <Button label="＋ Add your own" outline color={colors.accentText} onPress={() => setEdit({ name: '', text: '' })} style={{ marginTop: 2 }} />}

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

function Part({ title, look, tips, onPick, hidden }) {
  const shown = tips.filter(([, , own]) => !hidden || own?.id !== hidden);
  if (!shown.length) return null;
  return (
    <>
      <Text style={styles.section} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      <View style={styles.list}>
        {shown.map(([name, text, own], i) => (
          <Pressable
            key={own?.id ?? name}
            disabled={!onPick}
            onPress={() => onPick(own)}
            accessible
            accessibilityRole={onPick ? 'button' : 'text'}
            accessibilityLabel={`${name}. ${text}`}
            accessibilityHint={onPick ? 'Opens it to change it' : undefined}
            style={({ pressed }) => [styles.row, i > 0 && styles.line, pressed && { opacity: 0.6 }]}
          >
            <View style={[styles.mark, { backgroundColor: `${look.color}24` }]}>
              <Ionicons name={look.icon} size={14} color={look.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{name}</Text>
              {text ? <Text style={styles.text}>{text}</Text> : null}
            </View>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function Editor({ at, tip, onDone }) {
  const { saveTip, deleteTip } = useStore();
  const [name, setName] = useState(tip.name);
  const [text, setText] = useState(tip.text);
  const save = () => {
    saveTip(at, { ...tip, name: name.trim(), text: text.trim() });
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
        onChangeText={setName}
        placeholder="What it is"
        placeholderTextColor={colors.muted}
        accessibilityLabel="What it is"
        style={[styles.input, { fontWeight: '700' }]}
        maxLength={60}
        autoFocus={!tip.id}
        returnKeyType="next"
      />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="How to do it"
        placeholderTextColor={colors.muted}
        accessibilityLabel="How to do it"
        style={[styles.input, styles.long]}
        maxLength={600}
        multiline
      />
      <View style={styles.buttons}>
        <Button label={tip.id ? 'Delete' : 'Cancel'} outline color={tip.id ? colors.danger : colors.muted} onPress={tip.id ? remove : onDone} style={{ flex: 1 }} />
        <Button label="Save" disabled={!name.trim()} onPress={save} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function Index({ onPick }) {
  const { state } = useStore();
  return tipsIndex().map(({ title, pages }) => (
    <View key={title}>
      <Text style={styles.section} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      <View style={styles.list}>
        {pages.map((page, i) => {
          const own = tipsOf(state, page).length;
          return (
            <Pressable key={page} onPress={() => onPick(page)} accessibilityRole="button" accessibilityLabel={own ? `${page}, ${own} of yours` : page} style={({ pressed }) => [styles.row, styles.pick, i > 0 && styles.line, pressed && { opacity: 0.6 }]}>
              <HabitIcon habit={{ name: page, emoji: TIPS[page].emoji, stat: presetFor(page)?.[2] ?? 'discipline' }} size={32} />
              <Text style={[styles.name, { flex: 1 }]}>{page}</Text>
              {own ? <Ionicons name={YOURS.icon} size={14} color={YOURS.color} /> : null}
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          );
        })}
      </View>
    </View>
  ));
}

const styles = accentStyles(() => ({
  body: { padding: 20, paddingTop: 14, paddingBottom: 60 },
  section: { color: colors.muted, fontSize: 13, letterSpacing: 1.2, marginTop: 8, marginBottom: 8, ...pixel },
  list: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, paddingHorizontal: 14, marginBottom: 14 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 13 },
  pick: { alignItems: 'center', paddingVertical: 8, minHeight: MIN_TAP + 6 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  mark: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  text: { color: '#B9B9C8', fontSize: 15, lineHeight: 21, marginTop: 3 },
  empty: { color: colors.muted, fontSize: 15, textAlign: 'center', marginVertical: 26 },
  editor: { paddingVertical: 14, gap: 10 },
  input: { color: colors.text, fontSize: 16, backgroundColor: colors.cardAlt, borderRadius: 12, paddingHorizontal: 14, minHeight: MIN_TAP + 2 },
  long: { minHeight: 96, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' },
  buttons: { flexDirection: 'row', gap: 10 },
  from: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 16 },
  all: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, minHeight: MIN_TAP, marginTop: 6 },
  allText: { color: colors.accentText, fontSize: 16, fontWeight: '600' },
}));
