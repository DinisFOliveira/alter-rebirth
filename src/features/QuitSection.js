import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, PromptModal } from './components';
import { useNow } from './now';
import QuitHero from './QuitHero';
import QuitLight from './QuitLight';
import QuitPage, { NextBar, QuitPrompt } from './QuitPage';
import { bigTime, inTime, quitLook } from './quitRules';
import { useStore } from './store';
import { colors, MIN_TAP, pixelBold } from './theme';

const DAY = 24 * 60 * 60 * 1000;

function QuitCard({ quit, now, width, onOpen, onHard, onStart }) {
  // One just added, or just started again, is ahead of the minute clock.
  const look = quitLook(quit, Math.max(now, quit.startedAt));
  return (
    <View style={styles.card}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${quit.name}, free for ${bigTime(look.ms).join(' ')}. Next: ${look.next.label}, ${inTime(look.next.left)}`} style={({ pressed }) => pressed && { opacity: 0.85 }}>
        <QuitHero quit={quit} look={look} width={width} height={186} />
        <View style={styles.bar}>
          <NextBar look={look} />
        </View>
      </Pressable>
      <View style={styles.foot}>
        <Pressable onPress={onHard} accessibilityRole="button" accessibilityHint="A minute of slow breathing" style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
          <Ionicons name="leaf-outline" size={17} color={colors.gold} />
          <Text style={styles.hard}>Hard moment?</Text>
        </Pressable>
        {look.ms < DAY && !quit.resets ? (
          <Pressable onPress={onStart} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
            <Text style={styles.quiet}>Stopped before today?</Text>
          </Pressable>
        ) : (
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        )}
      </View>
    </View>
  );
}

/**
 * What you are leaving behind, shown on Progress: each quit is a lighthouse that every clean day helps to build. Tap one
 * for its page. Nothing here asks anything of you, and a slip takes nothing down.
 */
export default function QuitSection() {
  const { state, addQuit } = useStore();
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(240, Math.min(screen, 640) - 42));
  const now = useNow().getTime();
  const [open, setOpen] = useState(null); // { id, breathe } of the quit whose page is open
  const [ask, setAsk] = useState(null);
  const [adding, setAdding] = useState(false);

  return (
    <View style={{ marginTop: 10 }}>
      <Text style={styles.section} accessibilityRole="header">
        Quit
      </Text>
      <View onLayout={(e) => setWidth((e.nativeEvent.layout.width || width + 2) - 2)}>
        {state.quits.length ? (
          state.quits.map((q) => (
            <QuitCard
              key={q.id}
              quit={q}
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
              <QuitLight built={5} id="first" width={width} height={150} />
              <Text style={styles.emptyText}>Leaving something behind? Every clean day builds its light.</Text>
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
        onSubmit={(name) => addQuit(name)}
        onClose={() => setAdding(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { color: colors.text, fontSize: 22, fontWeight: '800', marginBottom: 12, ...pixelBold },
  card: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, borderTopColor: colors.borderHi, backgroundColor: colors.card, overflow: 'hidden', marginBottom: 14 },
  bar: { paddingHorizontal: 16, paddingTop: 14 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 6, paddingRight: 12, paddingVertical: 4 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: MIN_TAP, paddingHorizontal: 10 },
  hard: { color: colors.gold, fontSize: 15, fontWeight: '600' },
  quiet: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  empty: { height: 150, justifyContent: 'center' },
  emptyText: { color: colors.text, fontSize: 16, fontWeight: '600', lineHeight: 22, paddingLeft: 18, width: '58%' },
});
