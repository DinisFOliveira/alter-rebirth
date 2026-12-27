import React, { useContext, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import AlterAvatar from '../AlterAvatar';
import AlterFire from '../AlterFire';
import { SpeechBubble, useAlterTalk } from '../AlterTalk';
import Scenery, { sceneFor } from '../Scenery';
import { Feet } from '../ShadowWall';
import AttributeRow, { hasAttributes } from '../AttributeRow';
import BalanceCard from '../BalanceCard';
import LevelCard from '../LevelCard';
import MonthCards from '../MonthCards';
import { monthCards } from '../cardRules';
import NextHabit from '../NextHabit';
import { stageIndexFor, stages, wornStage } from '../alter';
import { ALTER_STYLES, alterStyle, isPictured } from '../alterStyle';
import { Button, PromptModal } from '../components';
import { fireOf, starOf } from '../fire';
import { TabContext, useBarScroll } from '../nav';
import { colors, pixelBold, TAB_BAR_SPACE } from '../theme';
import { dayKey, useStore } from '../store';
import { moodNow } from '../insights';
import { RULES, progression } from '../progression';
import { alterCalled } from '../guide';
import { isNewcomer } from '../newcomer';
import { useNow } from '../now';

const AVATAR = 250;

/** Who you are becoming: your alter, the next thing to do for it, and the one that comes after it. */
export default function AlterScreen() {
  // The page tells the tab bar how it scrolls, so the bar shrinks on the way down.
  const barScroll = useBarScroll();
  const { state, setAlterName, setPref } = useStore();
  const [renaming, setRenaming] = useState(false);
  const openTab = useContext(TabContext);
  /** Where a part of your balance lives. */
  const openArea = ({ key, tab, view }) => {
    if (key === 'sleep') setPref('progressView', 'health');
    else if (view) setPref('trainView', view);
    openTab?.(tab);
  };

  const now = useNow();
  const today = dayKey(now);
  const prog = progression(state, today);
  const lv = prog;
  const mood = moodNow(state, now, prog);
  const { said, talk } = useAlterTalk(state, now, lv.level);
  const [pathOpen, setPathOpen] = useState(false);
  // The style picked shows in the card at once; the app takes it as the card closes, because every screen is made again.
  const [style, setStyle] = useState(alterStyle);
  const levelStage = stageIndexFor(lv.level);
  const stageIndex = wornStage(state, levelStage);
  // The alter tapped in the path, waiting to know if you want to equip it.
  const [asked, setAsked] = useState(null);
  const tried = asked === null ? null : stages(style)[asked];
  const closePath = () => {
    setPathOpen(false);
    setAsked(null);
    if (style !== alterStyle()) setPref('alterStyle', style);
  };
  const equip = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    // The one of your level isn't kept as a choice: it goes on changing as you level up.
    setPref('alterStage', asked === levelStage ? null : asked);
    closePath();
  };
  const [hero, setHero] = useState({ w: 0, h: 0 });
  const scene = sceneFor(prog.streak);
  const stage = stages()[stageIndex];
  const fire = fireOf(state, today, mood.key === 'asleep');
  const lastStrike = prog.strikes === RULES.strikesToRelapse - 1;
  const healNote = !prog.healIn ? '' : prog.healIn === 1 ? 'The next perfect day heals a strike.' : `${prog.healIn} perfect days in a row heal a strike.`;
  const fresh = isNewcomer(state, today);
  // On level 1 there is none to drop to.
  const falls = lv.level > 1 ? 'it drops a level' : 'this level starts over';
  const strikeNote = lastStrike
    ? `One more missed day and ${lv.level > 1 ? `${alterCalled(state)} drops a level` : falls}. ${healNote}`.trim()
    : [fresh ? `At ${RULES.strikesToRelapse}, ${falls}.` : '', healNote].filter(Boolean).join(' ');

  return (
    <View style={{ flex: 1 }}>
      <ScrollView {...barScroll} contentContainerStyle={{ padding: 20, paddingBottom: TAB_BAR_SPACE }}>
        <View style={styles.hero} onLayout={(e) => setHero({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          {/* The sky follows your perfect days in a row. */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Scenery streak={prog.streak} width={hero.w} height={hero.h} wall={stage} tag="alter" asleep={mood.key === 'asleep'} moonY={mood.key === 'asleep' ? 0.14 : 0.3} />
          </View>
          <Pressable
            onPress={() => setRenaming(true)}
            style={[styles.nameRow, said && styles.quiet]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`${state.alterName}. Rename your alter`}
          >
            <Text style={styles.name}>{state.alterName}</Text>
            <Ionicons name="pencil" size={16} color="#D5D8E6" />
          </Pressable>
          <Text style={[styles.stage, { color: stage.color }, said && styles.quiet]}>
            {stage.name.toUpperCase()} · LEVEL {lv.level}
          </Text>
          <View style={styles.avatarBox}>
            <View style={{ width: AVATAR, height: AVATAR }}>
              {/* What you did today burns around it. */}
              <AlterFire size={AVATAR} {...fire} colors={stage} long={isPictured(alterStyle()) ? 0.5 : 0.6} tag="alter" />
              <AlterAvatar stage={stageIndex} size={AVATAR} mood={mood.key} star={starOf(state, today)} label={`${state.alterName}, a level ${lv.level} alter`} onTouch={talk} />
              <Feet colors={stage} size={AVATAR} width={hero.w} tag="alter" />
            </View>
            <SpeechBubble said={said} bottom={AVATAR - 34} />
          </View>
          <Text style={styles.sceneText}>
            {fresh && !prog.streak
              ? 'A perfect day brings the first light'
              : `🔥 ${prog.streak} perfect ${prog.streak === 1 ? 'day' : 'days'}${scene.next ? ` · ${scene.nextName} in ${scene.next} ${scene.next === 1 ? 'day' : 'days'}` : ''}`}
          </Text>
        </View>
        {/* Strikes show only once you have one. */}
        {prog.strikes > 0 ? (
          <View
            style={styles.strikes}
            accessible
            accessibilityLabel={`${prog.strikes} of ${RULES.strikesToRelapse} strikes. ${strikeNote}`}
          >
            <Text style={styles.strikeIcons}>
              {Array.from({ length: RULES.strikesToRelapse }, (_, i) => (i < prog.strikes ? '❌' : '⚪')).join('  ')}
            </Text>
            <Text style={[styles.strikeNote, lastStrike && { color: colors.danger }]}>{strikeNote}</Text>
          </View>
        ) : null}

        <NextHabit state={state} now={now} />
        <LevelCard prog={prog} stage={levelStage} best={state.bestStage ?? 0} onPath={() => setPathOpen(true)} />
        {/* Not before there is a habit: four zeros and an empty box say nothing. */}
        {state.habits.length ? (
          <>
            {fresh && !hasAttributes(state) ? null : <AttributeRow />}
            <BalanceCard state={state} today={today} onOpen={openArea} />
            {/* Its first card comes with the first of the month. */}
            {fresh && !monthCards(state, today).length ? null : <MonthCards today={today} />}
          </>
        ) : null}

        <Modal visible={pathOpen} transparent animationType="fade" onRequestClose={closePath}>
          <View style={styles.backdrop}>
            {/* Tapping the dimmed area around the card closes it. */}
            <Pressable style={StyleSheet.absoluteFill} onPress={closePath} accessibilityRole="button" accessibilityLabel="Close" />
            <View style={styles.pathCard} accessibilityViewIsModal>
              <View style={styles.rowBetween}>
                <Text style={styles.pathTitle} accessibilityRole="header">
                  {tried ? `Equip ${tried.name}?` : 'Evolution path'}
                </Text>
                <Pressable onPress={closePath} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
                  <Ionicons name="close" size={20} color={colors.muted} />
                </Pressable>
              </View>
              {tried ? (
                <View style={styles.tried}>
                  <AlterAvatar stage={asked} size={220} look={style} tag="tried" />
                  <Text style={[styles.triedLevel, { color: tried.color }]}>LEVEL {tried.minLevel}</Text>
                  <Text style={styles.triedText}>{tried.desc}</Text>
                  <View style={styles.triedButtons}>
                    <Button outline label="Not now" color={colors.muted} onPress={() => setAsked(null)} style={{ flex: 1 }} />
                    <Button label="Equip" color={tried.color} onPress={equip} style={{ flex: 1 }} />
                  </View>
                </View>
              ) : (
                <>
                  {/* Tapping one you have unlocked asks if you want to equip it. */}
                  <View style={styles.path}>
                    {stages(style).map((st, i) => {
                      // Once unlocked, an alter stays unlocked, even after a relapse.
                      const unlocked = i <= Math.max(levelStage, state.bestStage ?? 0);
                      const on = i === stageIndex;
                      return (
                        <Pressable
                          key={st.name}
                          disabled={!unlocked || on}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setAsked(i);
                          }}
                          style={[styles.pathItem, unlocked ? on && { borderColor: st.color, backgroundColor: `${st.color}1F` } : styles.pathLocked]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on, disabled: !unlocked || on }}
                          accessibilityLabel={!unlocked ? `Locked until level ${st.minLevel}` : `${st.name}, level ${st.minLevel}${on ? ', equipped' : ''}`}
                        >
                          <AlterAvatar stage={i} size={48} animated={false} locked={!unlocked} look={style} tag={`path${style}`} />
                          {unlocked ? null : <Ionicons name="lock-closed" size={11} color={colors.muted} style={styles.pathLock} />}
                          <Text style={[styles.pathName, unlocked && { color: st.color }]}>{unlocked ? st.name : '???'}</Text>
                          <Text style={styles.pathLevel}>Lv {st.minLevel}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {/* Your alter in each style: tapping one shows the whole path in it. */}
                  <View style={styles.path} accessibilityRole="radiogroup" accessibilityLabel="Style of your alter">
                    {ALTER_STYLES.map(({ key, name }) => {
                      const on = key === style;
                      const st = stages(key)[stageIndex];
                      return (
                        <Pressable
                          key={key}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setStyle(key);
                          }}
                          style={[styles.look, on && { borderColor: st.color, backgroundColor: `${st.color}1F` }]}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: on }}
                          accessibilityLabel={name}
                        >
                          <AlterAvatar stage={stageIndex} size={62} animated={false} look={key} tag={`look${key}`} />
                          <Text style={[styles.lookName, on && { color: st.color }]}>{name}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
            </View>
          </View>
        </Modal>

        <PromptModal
          visible={renaming}
          title="Name your alter"
          placeholder="e.g. Phoenix"
          submitLabel="Save"
          onSubmit={(name) => setAlterName(name.slice(0, 24))}
          onClose={() => setRenaming(false)}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginBottom: 14, paddingTop: 18, paddingBottom: 16, borderRadius: 24, overflow: 'hidden', backgroundColor: '#07070F' },
  avatarBox: { alignSelf: 'stretch', alignItems: 'center' },
  // Under the alter, with room around it: the strikes and what they mean.
  strikes: { alignItems: 'center', marginTop: 2, marginBottom: 18, paddingHorizontal: 24 },
  strikeIcons: { fontSize: 18, letterSpacing: 1 },
  strikeNote: { color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 6 },
  // The name makes room for the bubble while the alter talks.
  quiet: { opacity: 0 },
  // Over the flames, which rise up to here on a good day.
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 1 },
  name: { color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: 0, ...pixelBold },
  // A dark pill, so the stage's colour reads on any sky.
  stage: { zIndex: 1, fontSize: 13, fontWeight: '800', letterSpacing: 1.5, marginTop: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(8, 8, 16, 0.72)' },
  sceneText: { color: '#F2F2F7', fontSize: 14, fontWeight: '600', marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 },
  pathCard: { backgroundColor: colors.card, borderRadius: 22, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 14 },
  pathTitle: { color: colors.text, fontSize: 18, ...pixelBold },
  // Ten alters: two rows of five.
  path: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pathItem: {
    width: '18%',
    flexGrow: 1,
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  // The one being tried on.
  tried: { alignItems: 'center' },
  triedLevel: { fontSize: 13, letterSpacing: 1.5, marginTop: 8, ...pixelBold },
  triedText: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 8, paddingHorizontal: 8 },
  triedButtons: { flexDirection: 'row', alignSelf: 'stretch', gap: 10, marginTop: 20 },
  look: { width: '22%', flexGrow: 1, alignItems: 'center', gap: 4, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 4, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.cardAlt },
  lookName: { color: colors.muted, fontSize: 11, lineHeight: 14, fontWeight: '700', textAlign: 'center' },
  // Lighter, so the black silhouette shows.
  pathLocked: { backgroundColor: colors.borderHi, borderColor: colors.borderHi },
  pathLock: { position: 'absolute', top: 6, right: 6 },
  pathName: { color: colors.muted, fontSize: 10, fontWeight: '700', marginTop: 2 },
  pathLevel: { color: colors.muted, fontSize: 10, marginTop: 1 },
});
