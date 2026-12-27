import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from './components';
import { STREAK_BLOCK, STREAK_XP, programStatus } from './program';
import { CORE_XP, EXTRA_MAX, FOCUS_MAX, FOCUS_STEP, FULL_WORKOUT, RULES, progression, ruleSetOn, SOCIAL_MISS } from './progression';
import { gentleNext, strikesFrom } from './gentle';
import { BAD_DAY_EVERY } from './wellbeing';
import { useNow } from './now';
import { shortDate } from './plan';
import { dayKey, useStore } from './store';
import { accentStyles, colors, MIN_TAP, numBold, pixel } from './theme';

/** What the rules in use say about XP and missed days. */
function rulesText(rules, name) {
  const { missPenalty: cost } = RULES;
  return [
    ...(rules.shared
      ? [
          `Your core habits share ${CORE_XP} XP a day, however many they are. The others give up to ${EXTRA_MAX} XP a day, and a workout counts in full from ${FULL_WORKOUT} sets.`,
          `With 3 core habits or more, one left out is no strike: the multiplier only slips a little.`,
        ]
      : []),
    ...(rules.byMinute ? [`Focus gives 1 XP for every ${FOCUS_STEP} minutes, up to ${FOCUS_MAX} XP a day.`] : []),
    ...(rules.gentle
      ? ['A missed day only cuts your multiplier in half. XP and levels are never lost.']
      : [
          `A missed day costs ${cost} XP, ${cost * 2} for the second in a row${rules.missCap <= 3 ? ` and ${cost * 3} from the third on` : `, ${cost * 3} for the third…`}. It also ${rules.keepHalf ? 'cuts your multiplier in half' : 'resets your streak'} and gives you a strike.`,
          rules.relapseMax < Infinity
            ? `${RULES.strikesToRelapse} strikes = relapse: ${name} loses up to ${rules.relapseMax} XP, and can drop a level.`
            : `${RULES.strikesToRelapse} strikes = relapse: ${name} falls back to the start of the previous level, and can lose its evolution.`,
          `${RULES.healAfter} perfect days in a row heal one strike.`,
          `A week that ends without its challenge costs ${SOCIAL_MISS} XP.`,
          ...(rules.shared ? [`Call it a rough day on Today, once every ${BAD_DAY_EVERY} days, and nothing can be lost: no XP, no strike.`] : []),
        ]),
  ];
}

/** The streak bonus and how levels work, in Settings. */
export default function LevelsCard() {
  const { state, setGentle } = useStore();
  const [showRules, setShowRules] = useState(false);
  const today = dayKey(useNow());
  const run = programStatus(state, today);
  const prog = progression(state, today);
  // The block of 5 in progress: a block closed today stays full until tomorrow.
  const justClosed = prog.todayPerfect && prog.streak > 0 && prog.streak % STREAK_BLOCK === 0;
  const filled = justClosed ? STREAK_BLOCK : prog.streak % STREAK_BLOCK;
  const left = STREAK_BLOCK - filled;
  const nextBox = !justClosed && !prog.todayPerfect && !prog.todayVacation && run.coreCount > 0 ? filled : -1;
  const streakNote =
    run.coreCount === 0
      ? `Pick core habits to start: ${STREAK_BLOCK} perfect days in a row give +${STREAK_XP} XP.`
      : prog.todayVacation
        ? 'Time off: the streak is paused.'
        : justClosed
          ? `${prog.streak} in a row: +${STREAK_XP} XP today! The next ${STREAK_BLOCK} start tomorrow.`
          : `${left} more perfect ${left === 1 ? 'day' : 'days'} in a row for +${STREAK_XP} XP`;

  const gentle = gentleNext(state, today);
  const starts = strikesFrom(state, today); // your first week: the rules say what comes after it
  const changing = gentle !== ruleSetOn(state, today).gentle;

  return (
    <Card>
      <View style={styles.streakHead}>
        <Text style={styles.subTitle}>STREAK BONUS</Text>
      </View>
      <View
        style={styles.blocks}
        accessible
        accessibilityLabel={`Streak bonus: ${filled} of ${STREAK_BLOCK} perfect days in a row. ${streakNote}`}
      >
        {Array.from({ length: STREAK_BLOCK }, (_, i) => {
          const on = i < filled;
          const last = i === STREAK_BLOCK - 1;
          return (
            <View key={i} style={[styles.block, on && styles.blockOn, i === nextBox && styles.blockNext]}>
              <Text style={[styles.blockText, last && !on && { color: colors.gold }]} maxFontSizeMultiplier={1.3}>
                {on ? '🔥' : last ? `+${STREAK_XP}` : i + 1}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.note}>{streakNote}</Text>

      <Pressable
        onPress={() => setShowRules((v) => !v)}
        accessibilityRole="button"
        aria-expanded={showRules}
        style={styles.rulesButton}
      >
        <Text style={styles.rulesButtonText}>{showRules ? 'Hide the rules' : 'How levels work'}</Text>
      </Pressable>
      {showRules ? (
        <View style={styles.rules}>
          {[
            `A perfect day means every core habit is done (${run.coreCount} right now). Hold a habit's name in Today to make it core.`,
            `Perfect days in a row multiply that day's XP: +${Math.round(RULES.streakBonus * 100)}% per day, up to ×${RULES.maxMultiplier}.`,
            `Every ${STREAK_BLOCK} perfect days in a row give +${STREAK_XP} XP. A missed day starts the count again; a rough day with its few habits done or a vacation pauses it.`,
            ...rulesText(ruleSetOn(state, starts ?? today), state.alterName),
            'Each level up is a new alter, up to level 10. Each level needs more XP than the last. Today is only judged once it ends.',
          ].map((t) => (
            <Text key={t} style={styles.rule}>
              • {t}
            </Text>
          ))}
          <Text style={styles.rule}>
            {starts ? `🌱 Nothing to lose in your first week. Strikes start on ${shortDate(starts)}.` : `${gentle ? '🌱 Nothing to lose' : '❌ Strikes and lost levels'}: ${changing ? 'from tomorrow.' : 'on now.'}`}
          </Text>
          {starts ? null : (
            <Pressable onPress={() => setGentle(!gentle)} accessibilityRole="button" style={styles.rulesButton}>
              <Text style={styles.rulesButtonText}>{changing ? 'Undo' : gentle ? 'Bring strikes back, from tomorrow' : 'Play with nothing to lose, from tomorrow'}</Text>
            </Pressable>
          )}
          {prog.lost ? <Text style={[styles.rule, { color: colors.danger }]}>XP lost so far: {prog.lost}</Text> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = accentStyles(() => ({
  streakHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  blocks: { flexDirection: 'row', gap: 6 },
  block: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardAlt,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.cardAlt,
  },
  blockOn: { backgroundColor: '#2E1C10', borderColor: colors.fire },
  blockNext: { borderColor: colors.fire, borderStyle: 'dashed' },
  blockText: { color: colors.muted, fontSize: 14, fontWeight: '800', ...numBold },
  note: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 8 },
  subTitle: { color: colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, marginBottom: 6, ...pixel },
  rulesButton: { alignSelf: 'center', minHeight: MIN_TAP, justifyContent: 'center', paddingHorizontal: 16, marginTop: 6, marginBottom: -8 },
  rulesButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
  rules: { marginTop: 8, gap: 6 },
  rule: { color: colors.muted, fontSize: 13, lineHeight: 19 },
}));
