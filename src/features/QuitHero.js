import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { eur } from './money';
import QuitLight from './QuitLight';
import { PIECES, bigTime, clockText } from './quitRules';
import { colors, num, numBold } from './theme';

/** The clock on top of the full days, live. It alone is drawn again each second. */
function Seconds({ since, style }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <Text style={[styles.clock, style]}>{clockText(now - since)}</Text>;
}

/** The lighthouse, with the time since the last slip in front of it as the one big number. */
export default function QuitHero({ quit, look, width, height, alive, showName = true }) {
  const [value, unit] = bigTime(look.ms);
  const day = look.built >= 10 && styles.day; // the sky is bright from the sunrise on
  const said = [`${quit.name}: free for ${value} ${unit}`, look.saved ? `${eur(look.saved)} kept` : null, `Lighthouse: ${look.built ? PIECES[look.built - 1] : 'a lantern on a rock'}`];
  return (
    <View style={{ height, overflow: 'hidden' }} accessible accessibilityLabel={said.filter(Boolean).join('. ')}>
      <QuitLight built={look.built} id={quit.id} width={width} height={height} alive={alive} />
      <View style={styles.heroText}>
        <Text style={[styles.name, day]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {showName ? quit.name : 'Free for'}
        </Text>
        <Text style={styles.big} maxFontSizeMultiplier={1.15}>
          {value}
          <Text style={[styles.unit, day]}> {unit}</Text>
        </Text>
        <Seconds since={quit.startedAt} style={day} />
        {look.saved ? <Text style={[styles.saved, day]}>{eur(look.saved)} kept</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroText: { padding: 18, alignItems: 'flex-start', maxWidth: '64%' },
  name: { color: '#D5DAF5', fontSize: 15, fontWeight: '700' },
  big: { color: colors.text, fontSize: 56, lineHeight: 62, ...numBold },
  unit: { fontSize: 22, color: '#D5DAF5' },
  clock: { color: '#C3CAEC', fontSize: 16, ...num },
  saved: { color: '#FFE3A0', fontSize: 15, marginTop: 5, ...numBold },
  day: { color: '#FFFFFF' },
});
