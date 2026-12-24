import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nowHHMM } from './clock';
import { Button, KEYBOARD_DONE, KeyboardDoneBar, PageSheet } from './components';
import { SheetScroll } from './sheets';
import { dayKey, parseDay } from './dates';
import { foodEmoji } from './foodEmoji';
import { QUICK_ADD, entryTotals, mealForTime } from './nutrition';
import { fmt, parseNumber } from './planUi';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP, num, numBold } from './theme';

/** Macro colours (the same as Macros): calories, protein, carbs, fat, and a bar that has gone past its goal. */
export const MACRO = { k: '#5F9DF7', p: '#FF8468', c: '#62BD8B', f: '#FFD15C', over: '#C4834A' };

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const shortDay = (key) => parseDay(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** A sheet from the bottom over a dimmed screen, with a grabber. */
export function BottomSheet({ visible, onClose, children }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
          <View style={styles.grabber} />
          {visible ? children : null}
        </View>
      </KeyboardAvoidingView>
      <KeyboardDoneBar />
    </Modal>
  );
}

/**
 * A month of days to pick from. Days after today, or before `oldest`, can't be picked.
 * `logged(day)` marks the days that have food with a dot.
 */
export function DayGrid({ selected, today, oldest, logged, onPick }) {
  const sel = parseDay(selected);
  const [month, setMonth] = useState({ y: sel.getFullYear(), m: sel.getMonth() });
  const first = new Date(month.y, month.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(month.y, month.m + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => dayKey(new Date(month.y, month.m, i + 1)))];
  while (cells.length % 7) cells.push(null);
  const rows = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const monthKey = (y, m) => y * 12 + m;
  const t = parseDay(today);
  const o = parseDay(oldest);
  const canBack = monthKey(month.y, month.m) > monthKey(o.getFullYear(), o.getMonth());
  const canNext = monthKey(month.y, month.m) < monthKey(t.getFullYear(), t.getMonth());
  const shift = (n) => setMonth(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));
  return (
    <View>
      <View style={styles.monthRow}>
        <Text style={styles.monthName}>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</Text>
        <Pressable onPress={() => shift(-1)} disabled={!canBack} accessibilityRole="button" accessibilityLabel="Previous month" style={[styles.arrow, !canBack && { opacity: 0.3 }]}>
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => shift(1)} disabled={!canNext} accessibilityRole="button" accessibilityLabel="Next month" style={[styles.arrow, !canNext && { opacity: 0.3 }]}>
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.week}>
        {LETTERS.map((l, i) => (
          <Text key={i} style={styles.letter}>
            {l}
          </Text>
        ))}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={styles.week}>
          {row.map((d, i) => {
            if (!d) return <View key={i} style={styles.cell} />;
            const off = d > today || d < oldest;
            const on = d === selected;
            return (
              <Pressable
                key={d}
                onPress={() => onPick(d)}
                disabled={off}
                accessibilityRole="button"
                aria-selected={on}
                accessibilityLabel={parseDay(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
                style={styles.cell}
              >
                <View style={[styles.dayDot, on && styles.dayOn]}>
                  <Text style={[styles.dayNum, d === today && { color: colors.accentText, fontWeight: '800' }, on && { color: colors.bg }, off && { opacity: 0.3 }]}>
                    {parseDay(d).getDate()}
                  </Text>
                </View>
                <View style={[styles.mark, logged?.(d) && !on && { backgroundColor: colors.muted }]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Pick a day from a month calendar. */
export function DayPickerSheet({ visible, selected, today, oldest, logged, onPick, onClose }) {
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <DayGrid
        selected={selected}
        today={today}
        oldest={oldest}
        logged={logged}
        onPick={(d) => {
          onPick(d);
          onClose();
        }}
      />
      <Button label="Today" outline color={colors.text} onPress={() => (onPick(today), onClose())} style={{ marginTop: 12 }} />
    </BottomSheet>
  );
}

/** 'HH:MM' from what was typed: "9" 09:00, "930" 09:30, "2351" 23:51. Null when it isn't a time. */
function parseTime(text) {
  const d = String(text).replace(/\D/g, '');
  if (!d.length || d.length > 4) return null;
  const h = Number(d.length <= 2 ? d : d.slice(0, d.length - 2));
  const m = d.length <= 2 ? 0 : Number(d.slice(-2));
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** A time in a pill: tap it and type the new time. It counts as you type: on the iPhone a button doesn't close the field first. */
export function TimeInput({ value, onChange, label = 'Time eaten' }) {
  const [text, setText] = useState(null); // while typing
  return (
    <TextInput
      value={text ?? value}
      onFocus={() => setText('')}
      onChangeText={(v) => {
        const d = v.replace(/\D/g, '').slice(0, 4);
        setText(d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d);
        const t = parseTime(d);
        if (t) onChange(t);
      }}
      onBlur={() => setText(null)}
      placeholder={value}
      placeholderTextColor={colors.muted}
      keyboardType="number-pad"
      inputAccessoryViewID={KEYBOARD_DONE}
      returnKeyType="done"
      maxLength={5}
      accessibilityLabel={`${label}, ${value}`}
      style={styles.pill}
    />
  );
}

/** "Eaten  [8 Dec 2026] [23:51]  Now": the day opens a calendar under it. */
export function WhenRow({ when, today, oldest, logged, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <View style={styles.whenRow}>
        <Text style={styles.whenLabel}>Eaten</Text>
        <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityLabel={`Day eaten, ${shortDay(when.day)}`} style={[styles.pillBox, open && styles.pillOpen]}>
          <Text style={styles.pillText}>{shortDay(when.day)}</Text>
        </Pressable>
        <TimeInput value={when.at} onChange={(at) => onChange({ ...when, at })} />
        <Pressable onPress={() => onChange({ day: today, at: nowHHMM() })} accessibilityRole="button" accessibilityLabel="Eaten now" style={styles.now} hitSlop={6}>
          <Text style={styles.nowText}>Now</Text>
        </Pressable>
      </View>
      {open ? (
        <View style={{ marginTop: 10 }}>
          <DayGrid
            selected={when.day}
            today={today}
            oldest={oldest}
            logged={logged}
            onPick={(day) => {
              onChange({ ...when, day });
              setOpen(false);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

/** "AMOUNT ————": an upper-case label with a line after it. */
export function SectionLabel({ children, style }) {
  return (
    <View style={[styles.section, style]}>
      <Text style={styles.sectionText}>{children}</Text>
      <View style={styles.sectionLine} />
    </View>
  );
}

/**
 * Move or copy foods to another day and time.
 * job: { title, confirm, day, at, many, onConfirm(day, at | null) } | null; with `many` the times stay unless you set one.
 */
export function WhenSheet({ job, today, oldest, logged, onClose }) {
  return (
    <BottomSheet visible={!!job} onClose={onClose}>
      {job ? <WhenBody job={job} today={today} oldest={oldest} logged={logged} onClose={onClose} /> : null}
    </BottomSheet>
  );
}

function WhenBody({ job, today, oldest, logged, onClose }) {
  const [day, setDay] = useState(job.day);
  const [at, setAt] = useState(job.many ? null : job.at);
  return (
    <>
      <Text style={styles.sheetTitle}>{job.title}</Text>
      <DayGrid selected={day} today={today} oldest={oldest} logged={logged} onPick={setDay} />
      <View style={[styles.whenRow, { marginTop: 8 }]}>
        <Text style={styles.whenLabel}>Time</Text>
        {at ? (
          <TimeInput value={at} onChange={setAt} />
        ) : (
          <Pressable onPress={() => setAt(job.at)} accessibilityRole="button" style={styles.pillBox}>
            <Text style={styles.pillText}>Same times</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => {
            setDay(today);
            setAt(nowHHMM());
          }}
          accessibilityRole="button"
          accessibilityLabel="Now"
          style={styles.now}
          hitSlop={6}
        >
          <Text style={styles.nowText}>Now</Text>
        </Pressable>
      </View>
      <Button
        label={`${job.confirm} to ${day === today ? 'today' : shortDay(day)}`}
        onPress={() => {
          job.onConfirm(day, at);
          onClose();
        }}
        style={{ marginTop: 16 }}
      />
    </>
  );
}

/**
 * Copy foods from another day, like Macros: pick the day, tick the foods, Copy.
 * Everything starts ticked; each copy keeps its time of day.
 */
export function CopySheet({ visible, pickDay = false, from, to, today, oldest, logged, onClose }) {
  return (
    <PageSheet visible={visible} onClose={onClose} color={colors.card} half>
      {visible ? <CopyBody start={from} pickFirst={pickDay} to={to} today={today} oldest={oldest} logged={logged} onClose={onClose} /> : null}
    </PageSheet>
  );
}

const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
// "YESTERDAY" (counted from today, like Macros), or "THU 3 DEC", above the foods you copy from.
const sinceLabel = (day, today) =>
  daysBetween(day, today) === 1 ? 'YESTERDAY' : parseDay(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '').toUpperCase();
// "Today", "Yesterday", "Friday" (this past week) or "Fri 4 Dec", in the title, like Macros.
const toLabel = (day, today) => {
  const n = daysBetween(day, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n < 7) return parseDay(day).toLocaleDateString('en-GB', { weekday: 'long' });
  return parseDay(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
};

function CopyBody({ start, pickFirst, to, today, oldest, logged, onClose }) {
  const { state, moveDiary } = useStore();
  const [from, setFrom] = useState(start);
  const [open, setOpen] = useState(pickFirst); // the calendar
  const list = [...(state.nutrition?.diary?.[from] || [])].sort((a, b) => (a.at || '').localeCompare(b.at || ''));
  const [off, setOff] = useState(() => new Set()); // the foods you un-ticked
  const picked = list.filter((e) => !off.has(e.id));
  const all = picked.length === list.length;
  const kcal = picked.reduce((sum, e) => sum + entryTotals(e).kcal, 0);
  const toggle = (id) =>
    setOff((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const pickDay = (d) => {
    setFrom(d);
    setOff(new Set());
    setOpen(false);
  };
  const copy = () => {
    if (!picked.length) return;
    moveDiary(
      from,
      picked.map((e) => e.id),
      to,
      null,
      true,
    );
    onClose();
  };
  const header = (
    <View style={styles.header}>
      <Pressable onPress={onClose} accessibilityRole="button" style={styles.headSide} hitSlop={16}>
        <Text style={styles.headBtn}>Cancel</Text>
      </Pressable>
      <Text style={styles.headTitle} accessibilityRole="header" numberOfLines={1}>
        Copy to {toLabel(to, today)}
      </Text>
      <Pressable onPress={copy} disabled={!picked.length} accessibilityRole="button" accessibilityLabel={`Copy ${picked.length} item${picked.length === 1 ? '' : 's'}`} style={[styles.headSide, { alignItems: 'flex-end' }]} hitSlop={16}>
        <Text style={[styles.headBtn, { fontWeight: '700' }, !picked.length && { color: colors.muted }]}>{all || !picked.length ? 'Copy' : `Copy ${picked.length}`}</Text>
      </Pressable>
    </View>
  );
  return (
    <View style={styles.screen}>
      <SheetScroll header={header} headerStyle={{ backgroundColor: colors.card }} contentStyle={styles.copyBody}>
        <View style={styles.whenRow}>
          <Text style={styles.whenLabel}>From</Text>
          <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityLabel={`Copy from ${shortDay(from)}`} style={[styles.pillBox, styles.copyPill, open && styles.pillOpen]}>
            <Text style={styles.pillText}>{shortDay(from)}</Text>
            <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.accentText} style={{ marginLeft: 6 }} />
          </Pressable>
        </View>
        {open ? <DayGrid selected={from} today={today} oldest={oldest} logged={logged} onPick={pickDay} /> : null}

        <View style={[styles.section, { marginTop: 18 }]}>
          <Text style={styles.sectionText}>{sinceLabel(from, today)}</Text>
          <View style={styles.sectionLine} />
          {list.length ? (
            <Pressable onPress={() => setOff(all ? new Set(list.map((e) => e.id)) : new Set())} accessibilityRole="button" hitSlop={10} style={styles.selAll}>
              <Text style={styles.selAllText}>{all ? 'Deselect All' : 'Select All'}</Text>
            </Pressable>
          ) : null}
        </View>

        {list.length ? (
          list.map((e, i) => {
            const on = !off.has(e.id);
            const quick = e.name === QUICK_ADD;
            const emoji = quick ? null : foodEmoji(e.name);
            const n = e.servings ?? 1;
            const amount = e.grams ? `${Math.round(e.grams * n)} g` : e.serving ? `${n === 1 ? '' : `${n} × `}${e.serving}` : '1 entry';
            const k = entryTotals(e).kcal;
            return (
              <Pressable
                key={e.id}
                onPress={() => toggle(e.id)}
                accessibilityRole="checkbox"
                aria-checked={on}
                accessibilityLabel={`${e.name}, ${k} calories, at ${e.at}`}
                style={({ pressed }) => [styles.copyRow, i > 0 && styles.copyLine, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name={on ? 'checkmark-circle-outline' : 'ellipse-outline'} size={28} color={on ? colors.text : colors.muted} />
                <View style={styles.copyPic}>
                  {emoji ? <Text style={{ fontSize: 22 }}>{emoji}</Text> : <Ionicons name={quick ? 'flash-outline' : 'restaurant-outline'} size={18} color={colors.muted} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.copyName} numberOfLines={1}>
                    {e.name}
                  </Text>
                  <Text style={styles.copyMeta} numberOfLines={1}>
                    {[e.at, amount].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text style={styles.copyKcal}>{fmt(k)}</Text>
              </Pressable>
            );
          })
        ) : (
          <Text style={styles.copyEmpty}>Nothing logged on this day.</Text>
        )}

        {list.length ? <Text style={styles.copyFoot}>{picked.length ? `${fmt(kcal)} kcal. Each copy keeps its time of day.` : 'Tick the foods to copy.'}</Text> : null}
      </SheetScroll>
    </View>
  );
}

/** Edit a logged food: its name, amount (or numbers, for a quick add), when you ate it and a note. */
export function EntrySheet({ entry, day, today, oldest, logged, onClose }) {
  const [last, setLast] = useState(entry);
  if (entry && entry !== last) setLast(entry);
  const shown = entry || last;
  return (
    <PageSheet visible={!!entry} onClose={onClose} color={colors.card}>
      {shown ? <EntryBody key={shown.id} entry={shown} day={day} today={today} oldest={oldest} logged={logged} onClose={onClose} /> : null}
    </PageSheet>
  );
}

function EntryBody({ entry, day, today, oldest, logged, onClose }) {
  const { updateDiary, moveDiary } = useStore();
  const n = entry.servings ?? 1;
  const quick = !entry.grams && !entry.serving;
  const gramsKnown = entry.grams > 0;
  const start = entryTotals(entry);
  const [name, setName] = useState(entry.name);
  const [unit, setUnit] = useState(gramsKnown ? 'g' : 'serving');
  const [amount, setAmount] = useState(gramsKnown ? String(Math.round(entry.grams * n)) : String(n));
  const [nums, setNums] = useState({ kcal: String(start.kcal), protein: String(Math.round(start.protein)), carbs: String(Math.round(start.carbs)), fat: String(Math.round(start.fat)) });
  const [when, setWhen] = useState({ day, at: entry.at });
  const [note, setNote] = useState(entry.note || '');

  const value = parseNumber(amount, unit === 'g' ? 1 : 0.1, unit === 'g' ? 5000 : 50);
  const factor = value == null ? null : unit === 'g' ? value / entry.grams : value;
  const read = (t, max) => (t.trim() ? parseNumber(t, 0, max) : 0);
  const q = { kcal: read(nums.kcal, 10000), protein: read(nums.protein, 600), carbs: read(nums.carbs, 1500), fat: read(nums.fat, 600) };
  const totals = quick ? q : factor != null ? entryTotals({ ...entry, servings: factor }) : null;
  const ok = !!name.trim() && (quick ? nums.kcal.trim() !== '' && Object.values(q).every((v) => v != null) : factor != null);
  const emoji = foodEmoji(name);

  const save = () => {
    if (!ok) return;
    const changes = {
      name: name.trim(),
      note: note.trim() || undefined,
      at: when.at,
      meal: mealForTime(when.at),
      ...(quick ? { ...q, servings: 1 } : { servings: Math.round(factor * 1000) / 1000 }),
    };
    updateDiary(day, entry.id, changes);
    if (when.day !== day) moveDiary(day, [entry.id], when.day, when.at);
    onClose();
  };

  const switchUnit = (u) => {
    if (u === unit) return;
    if (factor != null) setAmount(u === 'g' ? String(Math.round(factor * entry.grams)) : String(Math.round(factor * 100) / 100));
    setUnit(u);
  };

  return (
    <View style={styles.screen}>
      <SheetScroll
        headerStyle={{ backgroundColor: colors.card }}
        contentStyle={styles.body}
        header={
          <View style={styles.header}>
            <Pressable onPress={onClose} accessibilityRole="button" style={styles.headSide} hitSlop={16}>
              <Text style={styles.headBtn}>Cancel</Text>
            </Pressable>
            <Text style={styles.headTitle} accessibilityRole="header">
              Edit entry
            </Text>
            <Pressable onPress={save} disabled={!ok} accessibilityRole="button" style={[styles.headSide, { alignItems: 'flex-end' }]} hitSlop={16}>
              <Text style={[styles.headBtn, { fontWeight: '700' }, !ok && { color: colors.muted }]}>Save</Text>
            </Pressable>
          </View>
        }
      >
        <View style={styles.titleRow}>
          <View style={styles.pic}>
            {emoji ? <Text style={{ fontSize: 34 }}>{emoji}</Text> : <Ionicons name={name === QUICK_ADD ? 'flash-outline' : 'restaurant-outline'} size={26} color={colors.muted} />}
          </View>
          <View style={{ flex: 1 }}>
            <TextInput value={name} onChangeText={setName} accessibilityLabel="Name" style={styles.name} maxLength={60} placeholder={QUICK_ADD} placeholderTextColor={colors.muted} />
            {entry.brand ? <Text style={styles.brand}>{entry.brand}</Text> : null}
          </View>
        </View>

        <View style={styles.stats}>
          {[
            ['KCAL', totals?.kcal, '', MACRO.k],
            ['PROTEIN', totals?.protein, ' g', MACRO.p],
            ['CARBS', totals?.carbs, ' g', MACRO.c],
            ['FAT', totals?.fat, ' g', MACRO.f],
          ].map(([label, v, u, c]) => (
            <View key={label} style={{ flex: 1 }} accessible accessibilityLabel={`${label.toLowerCase()} ${v == null ? 'unknown' : Math.round(v)}${u}`}>
              <Text style={styles.statValue}>{v == null ? '–' : `${fmt(v)}${u}`}</Text>
              <View style={styles.statLabelRow}>
                <View style={[styles.statDot, { backgroundColor: c }]} />
                <Text style={styles.statLabel}>{label}</Text>
              </View>
            </View>
          ))}
        </View>

        <SectionLabel>{quick ? 'NUMBERS' : 'AMOUNT'}</SectionLabel>
        {quick ? (
          <View style={styles.numGrid}>
            {[
              ['kcal', 'Energy', 'kcal'],
              ['protein', 'Protein', 'g'],
              ['carbs', 'Carbs', 'g'],
              ['fat', 'Fat', 'g'],
            ].map(([k, label, u]) => (
              <View key={k} style={styles.numCell}>
                <Text style={styles.numLabel}>{label}</Text>
                <View style={[styles.numInputRow, q[k] == null && { borderBottomColor: colors.danger }]}>
                  <TextInput
                    value={nums[k]}
                    onChangeText={(v) => setNums((x) => ({ ...x, [k]: v }))}
                    keyboardType="decimal-pad"
                    inputAccessoryViewID={KEYBOARD_DONE}
                    accessibilityLabel={`${label} in ${u}`}
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                    style={styles.numInput}
                    maxLength={6}
                  />
                  <Text style={styles.numUnit}>{u}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <>
            <View style={[styles.amountRow, value == null && { borderBottomColor: colors.danger }]}>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                inputAccessoryViewID={KEYBOARD_DONE}
                accessibilityLabel={unit === 'g' ? 'Amount in grams' : 'Number of servings'}
                style={styles.amountInput}
                maxLength={6}
              />
              <Text style={styles.amountUnit}>{unit === 'g' ? 'g' : Number(amount) === 1 ? 'serving' : 'servings'}</Text>
            </View>
            {gramsKnown ? (
              <View style={styles.segment} accessibilityRole="radiogroup">
                {[
                  ['g', 'g'],
                  ['serving', 'servings'],
                ].map(([k, label]) => (
                  <Pressable key={k} onPress={() => switchUnit(k)} accessibilityRole="radio" aria-checked={unit === k} style={[styles.segBtn, unit === k && styles.segOn]}>
                    <Text style={[styles.segText, unit === k && { color: colors.text }]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {entry.serving ? <Text style={styles.hint}>1 serving = {entry.serving}</Text> : null}
          </>
        )}

        <SectionLabel style={{ marginTop: 28 }}>TIME</SectionLabel>
        <WhenRow when={when} today={today} oldest={oldest} logged={logged} onChange={setWhen} />

        <SectionLabel style={{ marginTop: 28 }}>NOTE</SectionLabel>
        <TextInput value={note} onChangeText={setNote} placeholder="Optional" placeholderTextColor={colors.muted} accessibilityLabel="Note" style={styles.note} multiline maxLength={200} />
      </SheetScroll>
      <KeyboardDoneBar />
    </View>
  );
}

const styles = accentStyles(() => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderHi },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.borderHi, marginBottom: 12 },
  sheetTitle: { color: colors.text, fontSize: 22, fontWeight: '800', marginBottom: 6 },
  monthRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TAP },
  monthName: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700' },
  arrow: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  letter: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 12, fontWeight: '600', paddingVertical: 6 },
  cell: { flex: 1, alignItems: 'center', minHeight: MIN_TAP, justifyContent: 'center', paddingVertical: 2 },
  dayDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.text },
  dayNum: { color: colors.text, fontSize: 16, ...num },
  mark: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
  whenRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 },
  whenLabel: { flex: 1, color: colors.text, fontSize: 17 },
  pillBox: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: colors.cardAlt },
  pillOpen: { borderWidth: 1, borderColor: colors.accentText },
  pillText: { color: colors.text, fontSize: 16, ...num },
  pill: { minHeight: 40, width: 82, borderRadius: 20, paddingHorizontal: 14, backgroundColor: colors.cardAlt, color: colors.text, fontSize: 16, textAlign: 'center', ...num },
  now: { minHeight: MIN_TAP, justifyContent: 'center', paddingLeft: 8 },
  nowText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  section: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  sectionText: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 1.4 },
  sectionLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  screen: { flex: 1, backgroundColor: colors.card },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  headSide: { width: 80, minHeight: MIN_TAP, justifyContent: 'center' },
  headTitle: { flex: 1, textAlign: 'center', color: colors.text, fontSize: 17, fontWeight: '700' },
  headBtn: { color: colors.text, fontSize: 17 },
  body: { padding: 20, paddingBottom: 60 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  pic: { width: 60, height: 60, borderRadius: 16, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontSize: 22, fontWeight: '800', paddingVertical: 2 },
  brand: { color: colors.muted, fontSize: 15, marginTop: 2 },
  stats: { flexDirection: 'row', marginTop: 26, marginBottom: 26 },
  statValue: { color: colors.text, fontSize: 21, ...numBold },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  statDot: { width: 7, height: 7, borderRadius: 4 },
  statLabel: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  amountRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  amountInput: { flex: 1, color: colors.text, fontSize: 20, minHeight: 56, ...num },
  amountUnit: { color: colors.muted, fontSize: 18 },
  segment: { flexDirection: 'row', marginTop: 14, padding: 3, borderRadius: 14, backgroundColor: colors.cardAlt },
  segBtn: { flex: 1, minHeight: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.borderHi },
  segText: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 13, marginTop: 10 },
  numGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 14 },
  numCell: { width: '46%' },
  numLabel: { color: colors.muted, fontSize: 14, marginBottom: 4 },
  numInputRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  numInput: { flex: 1, color: colors.text, fontSize: 20, minHeight: 48, ...num },
  numUnit: { color: colors.muted, fontSize: 16 },
  note: { color: colors.text, fontSize: 17, minHeight: 48, paddingVertical: 10 },
  selAll: { minHeight: MIN_TAP, justifyContent: 'center' },
  selAllText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  copyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66, paddingVertical: 8 },
  copyLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  copyPic: { width: 32, height: 32, borderRadius: 9, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  copyName: { color: colors.text, fontSize: 17 },
  copyMeta: { color: colors.muted, fontSize: 14, marginTop: 2, ...num },
  copyKcal: { color: colors.muted, fontSize: 17, ...num },
  copyFoot: { color: colors.muted, fontSize: 14, marginTop: 16 },
  copyEmpty: { color: colors.muted, fontSize: 16, marginTop: 14 },
  copyBody: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 40 },
  // Like Macros: the day sits in the middle of the row, not against the edge.
  copyPill: { marginRight: 96, flexDirection: 'row', alignItems: 'center' },
}));
