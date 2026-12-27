import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, G, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import AlterAvatar, { AlterFigure } from './AlterAvatar';
import { stages } from './alter';
import { Button, Card } from './components';
import { daysBetween } from './dates';
import { cardLines, monthCards, monthName, newCard } from './cardRules';
import { ANDROID } from './phone';
import { shareDrawing } from './shareDrawing';
import { PageSheet, SheetScroll, SheetTitle } from './sheets';
import { useStore } from './store';
import { accentStyles, colors, fonts, MIN_TAP, num, pixelBold } from './theme';

const W = 240;
const H = 356;
// Numbers are hard to tell apart in the pixel font.
const PLAIN = Platform.OS === 'ios' ? 'System' : 'sans-serif';

/** The card itself, one drawing, so it can be shared as a picture. `back` shows its other side. */
function CardArt({ card, width, back = false, svgRef }) {
  // Face down it gives nothing away.
  const color = back ? '#A3A9BC' : card.tier.color;
  const s = stages()[back ? 0 : card.stage];
  const lines = cardLines(card);
  const id = `${card.month}${width}${back ? 'b' : ''}`;
  const mood = card.tier.key === 'legendary' ? 'fire' : 'calm';
  // Several small ones side by side: Android forgets pictures inside a drawing when there are many, so there the alter
  // lies on top of it instead.
  const apart = ANDROID && !back && width < 200;
  const u = width / W;
  const text = (y, value, size, fill, font = fonts.pixelBold, weight = 'normal') => (
    <SvgText key={y} x={W / 2} y={y} fontSize={size} fill={fill} fontFamily={font} fontWeight={weight} textAnchor="middle">
      {value}
    </SvgText>
  );
  const art = (
    <Svg ref={svgRef} width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        <LinearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={s.glow} />
          <Stop offset="0.62" stopColor="#14142A" />
          <Stop offset="1" stopColor="#0E0E18" />
        </LinearGradient>
      </Defs>
      <Rect x={2} y={2} width={W - 4} height={H - 4} rx={20} fill={`url(#bg${id})`} stroke={color} strokeWidth={4} />
      <Rect x={10} y={10} width={W - 20} height={H - 20} rx={14} fill="none" stroke={color} strokeOpacity={0.35} strokeWidth={1.5} />
      {back ? (
        <>
          <G transform="translate(20 62)">
            <AlterFigure stage={3} locked tag={`back${id}`} />
          </G>
          {text(300, 'TAP TO TURN', 15, color)}
        </>
      ) : (
        <>
          {text(40, monthName(card.month).toUpperCase(), 21, color)}
          {text(57, `${card.month.slice(0, 4)} · No. ${card.no}`, 12, '#C4C4D6', PLAIN)}
          {apart ? null : (
            <G transform="translate(38 55) scale(0.82)">
              <AlterFigure stage={card.stage} mood={mood} tag={`card${id}`} />
            </G>
          )}
          {text(228, `Level ${card.level} · ${card.rank}`, 14, s.color, PLAIN, 'bold')}
          {lines.map((l, i) => text(253 + i * 19, l, 13, '#F2F2F7', PLAIN))}
          {text(335, card.tier.name.toUpperCase(), 12, color)}
        </>
      )}
    </Svg>
  );
  if (!apart) return art;
  return (
    <View>
      {art}
      <View pointerEvents="none" style={{ position: 'absolute', left: 38 * u, top: 55 * u }}>
        <AlterAvatar stage={card.stage} size={164 * u} animated={false} mood={mood} tag={`card${id}`} />
      </View>
    </View>
  );
}

function share(svg, card) {
  const message = `My ${monthName(card.month, true)}: ${cardLines(card).join(', ')}. Level ${card.level}, ${card.rank}.`;
  return shareDrawing(svg, { name: `alter-${card.month}`, width: W * 4, height: H * 4, message });
}

/** One card, big. A new one lies face down until you turn it. */
function CardSheet({ card, fresh, onTurned, onClose }) {
  const [down, setDown] = useState(fresh);
  const [turn] = useState(() => new Animated.Value(1));
  const [glow] = useState(() => new Animated.Value(0));
  const svg = useRef(null);
  const flip = () => {
    if (!down) return;
    Animated.timing(turn, { toValue: 0, duration: 220, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setDown(false);
      onTurned();
    });
  };
  // The other half of the turn, once the face is there.
  useEffect(() => {
    if (down || !fresh) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.timing(turn, { toValue: 1, duration: 380, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
    Animated.timing(glow, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [down, fresh, turn, glow]);
  return (
    <SheetScroll header={<SheetTitle onClose={onClose}>{monthName(card.month, true)}</SheetTitle>} contentStyle={styles.sheet}>
      <Pressable
        onPress={flip}
        disabled={!down}
        accessibilityRole={down ? 'button' : 'image'}
        accessibilityLabel={down ? 'Your new card, face down. Tap to turn it' : `${card.tier.name} card. Level ${card.level}, ${card.rank}. ${cardLines(card).join(', ')}`}
      >
        {/* A ring of the card's colour that spreads and fades as it lands. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            {
              borderColor: card.tier.color,
              opacity: glow.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.9, 0] }),
              transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }],
            },
          ]}
        />
        <Animated.View style={{ transform: [{ scaleX: turn }] }}>
          <CardArt card={card} width={310} back={down} svgRef={svg} />
        </Animated.View>
      </Pressable>
      {down ? null : <Button label="Share" outline color={colors.accentText} onPress={() => share(svg.current, card)} style={styles.share} />}
    </SheetScroll>
  );
}

function useCardSheet() {
  const { setPref } = useStore();
  const [open, setOpen] = useState(null); // { card, fresh }
  const [last, setLast] = useState(null);
  if (open && open !== last) setLast(open);
  const show = (card, fresh = false) => setOpen({ card, fresh });
  const shown = open || last;
  const [turned, setTurned] = useState(null); // the month of the card just turned over
  // Seen once it is turned: the banner leaves as the sheet closes, not under it.
  const close = () => {
    setOpen(null);
    if (turned) setPref('cardSeen', turned);
  };
  const sheet = (
    <PageSheet visible={!!open} onClose={close}>
      {shown ? <CardSheet key={`${shown.card.month}${shown.fresh}`} card={shown.card} fresh={shown.fresh} onTurned={() => setTurned(shown.card.month)} onClose={close} /> : null}
    </PageSheet>
  );
  return [show, sheet];
}

/** On Today, in the first days of a month: last month's card is waiting. */
export function NewCardBanner({ today }) {
  const { state } = useStore();
  const [show, sheet] = useCardSheet();
  const card = newCard(state, today);
  return (
    <>
      {card ? (
        <Pressable onPress={() => show(card, true)} accessibilityRole="button" style={({ pressed }) => [styles.banner, pressed && { opacity: 0.8 }]}>
          <CardArt card={card} width={44} back />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Your {monthName(card.month)} card is here</Text>
            <Text style={styles.muted}>Turn it over</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>
      ) : null}
      {sheet}
    </>
  );
}

/** The collection, on Progress: the newest first, after the month you are in. */
export default function MonthCards({ today }) {
  const { state } = useStore();
  const [show, sheet] = useCardSheet();
  const cards = monthCards(state, today);
  const fresh = newCard(state, today);
  const month = today.slice(0, 7);
  const next = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1);
  const left = daysBetween(today, `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`);
  const scroll = useRef(null);
  // A new month starts at the first card again.
  useEffect(() => scroll.current?.scrollTo?.({ x: 0, animated: false }), [month]);
  return (
    <Card>
      <View style={styles.head}>
        <Text style={styles.title}>Month cards</Text>
        {cards.length ? <Text style={styles.count}>{cards.length}</Text> : null}
      </View>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} style={styles.scroll}>
        <View style={styles.next} accessible accessibilityLabel={`${monthName(month)}: your card comes in ${left} ${left === 1 ? 'day' : 'days'}`}>
          <Ionicons name="lock-closed" size={18} color={colors.muted} />
          <Text style={styles.nextName} maxFontSizeMultiplier={1.2}>
            {monthName(month)}
          </Text>
          <Text style={styles.muted}>
            {left} {left === 1 ? 'day' : 'days'} left
          </Text>
        </View>
        {[...cards].reverse().map((c) => {
          const down = fresh?.month === c.month;
          return (
            <Pressable
              key={c.month}
              onPress={() => show(c, down)}
              accessibilityRole="button"
              accessibilityLabel={down ? `${monthName(c.month, true)}: a new card, face down` : `${monthName(c.month, true)}: ${c.tier.name} card, ${cardLines(c)[0]}`}
              style={({ pressed }) => pressed && { opacity: 0.8 }}
            >
              <CardArt card={c} width={112} back={down} />
            </Pressable>
          );
        })}
      </ScrollView>
      {sheet}
    </Card>
  );
}

const styles = accentStyles(() => ({
  sheet: { alignItems: 'center', padding: 24 },
  glow: { ...StyleSheet.absoluteFill, borderRadius: 28, borderWidth: 8 },
  share: { marginTop: 22, alignSelf: 'stretch' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: MIN_TAP,
    backgroundColor: colors.accentSoft,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.accentText,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  bannerTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13, marginTop: 2 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  count: { color: colors.muted, fontSize: 15, ...num },
  scroll: { marginTop: 12, marginHorizontal: -16 },
  row: { gap: 12, paddingHorizontal: 16 },
  next: {
    width: 112,
    height: (112 * H) / W,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderHi,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  nextName: { color: colors.text, fontSize: 15, marginTop: 6, ...pixelBold },
}));
