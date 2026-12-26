import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, PromptModal } from './components';
import { eur } from './money';
import MoneyPop from './MoneyPop';
import { useNow } from './now';
import QuitHero from './QuitHero';
import QuitLight, { stripesOf } from './QuitLight';
import QuitPage, { NextBar, QuitPrompt } from './QuitPage';
import { asksKept, bigTime, inTime, isRough, keptOf, needsCare, newlyKept, quitLook } from './quitRules';
import { useStore } from './store';
import { colors, MIN_TAP, numBold } from './theme';

const DAY = 24 * 60 * 60 * 1000;

function QuitCard({ quit, color, now, width, onOpen, onHard, onStart }) {
  const { state, seeKept } = useStore();
  // One just added, or just started again, is ahead of the minute clock.
  const at = Math.max(now, quit.startedAt);
  const look = quitLook(quit, at);
  const care = needsCare(quit.name) && look.ms < 30 * DAY;
  const kept = look.saved ? keptOf(state, quit, at) : null;
  // What came in since you were last here comes up out of the total, once.
  const fresh = kept ? newlyKept(quit, kept.total) : 0;
  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${quit.name}, free for ${bigTime(look.ms).join(' ')}. Next: ${look.next.label}, ${inTime(look.next.left)}`} style={({ pressed }) => pressed && { opacity: 0.85 }}>
        <QuitHero quit={quit} look={look} color={color} rough={isRough(state, quit, new Date(at))} width={width} height={186} />
        <View style={styles.bar}>
          {care ? <Text style={styles.care}>⚠️ Stopping this all at once can be dangerous. Read this first.</Text> : null}
          <NextBar look={look} />
        </View>
      </Pressable>
      <View style={styles.foot}>
        <Pressable onPress={onHard} accessibilityRole="button" accessibilityHint="A minute of breathing, then ten minutes of your plan" style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Ionicons name="leaf-outline" size={17} color={colors.gold} />
          <Text style={styles.hard}>Hard moment?</Text>
        </Pressable>
        {look.ms < DAY && !quit.resets ? (
          <Pressable onPress={onStart} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
            <Text style={styles.quiet}>Stopped before today?</Text>
          </Pressable>
        ) : (
          <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`Open ${quit.name}`} style={({ pressed }) => [styles.link, styles.more, pressed && { opacity: 0.6 }]}>
            {kept ? (
              <View>
                <View style={asksKept(quit, kept) && styles.asks}>
                  <Text style={styles.saved}>{eur(kept.free || kept.total)} kept</Text>
                </View>
                {fresh > 0 ? <MoneyPop key={quit.seenKept ?? 'first'} amount={fresh} step={quit.perDay || fresh} seed={quit.id} onDone={() => seeKept(quit.id, kept.total)} /> : null}
              </View>
            ) : quit.plan ? null : (
              <Text style={styles.quiet}>Make a plan</Text>
            )}
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

/**
 * What you are leaving behind, shown on Progress: each quit is a lighthouse, and every clean day brings one boat home to the
 * town across the water. Tap one for its page. A slip takes nothing down.
 */
export default function QuitSection() {
  const { state, addQuit } = useStore();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(240, Math.min(screen, 640) - 42));
  const now = useNow().getTime();
  const [open, setOpen] = useState(null); // { id, breathe } of the quit whose page is open
  const [ask, setAsk] = useState(null);
  const [adding, setAdding] = useState(false);
  const stripes = stripesOf(state.quits);

  return (
    <View>
      <View onLayout={(e) => setWidth((e.nativeEvent.layout.width || width + 2) - 2)}>
        {state.quits.length ? (
          state.quits.map((q) => (
            <QuitCard
              key={q.id}
              quit={q}
              color={stripes[q.id]}
              now={now}
              width={width}
              onOpen={() => setOpen({ id: q.id })}
              onHard={() => setOpen({ id: q.id, breathe: true })}
              onStart={() => setAsk({ kind: 'start', quit: q })}
            />
          ))
        ) : (
          <View style={styles.card}>
            <View style={styles.empty}>
              <QuitLight built={5} home={30} boat={0.45} id="first" width={width} height={150} alive />
              <Text style={styles.emptyText}>Leaving something behind? Every clean day brings one boat home.</Text>
            </View>
          </View>
        )}
      </View>

      <Button label="+ Quit something new" outline color={colors.accentText} onPress={() => setAdding(true)} />

      <QuitPage open={open} now={now} onClose={() => setOpen(null)} />
      <QuitPrompt ask={ask} onClose={() => setAsk(null)} />
      <PromptModal
        visible={adding}
        title="What do you want to quit?"
        placeholder="e.g. Social media scrolling"
        onSubmit={(name) => {
          const id = addQuit(name);
          // Its page asks for the plan: the first day is when you want one. After this window has slid away.
          setTimeout(() => setOpen({ id }), 500);
        }}
        onClose={() => setAdding(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, backgroundColor: colors.card, overflow: 'hidden', marginBottom: 14 },
  bar: { paddingHorizontal: 16, paddingTop: 14 },
  care: { color: colors.fire, fontSize: 14, lineHeight: 19, fontWeight: '600', marginBottom: 10 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 6, paddingRight: 12, paddingVertical: 4 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: MIN_TAP, paddingHorizontal: 10 },
  more: { minWidth: MIN_TAP, justifyContent: 'flex-end' },
  hard: { color: colors.gold, fontSize: 15, fontWeight: '600' },
  quiet: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  saved: { color: colors.gold, fontSize: 14, ...numBold },
  // Enough together to ask what to do with it.
  asks: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: 'rgba(255, 200, 69, 0.14)' },
  empty: { height: 150, justifyContent: 'center' },
  emptyText: { color: colors.text, fontSize: 16, fontWeight: '600', lineHeight: 22, paddingLeft: 18, width: '58%' },
});
