import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QuitLight from './QuitLight';
import { PIECES, bigTime, clockText } from './quitRules';
import { colors, num, numBold } from './theme';

const SECONDS_MS = 30 * 24 * 60 * 60 * 1000; // after a month nobody watches the seconds

/** The clock on top of the full days, live. It alone is drawn again each second. */
function Seconds({ since, style }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <Text style={[styles.clock, style]}>{clockText(now - since)}</Text>;
}

/**
 * The lighthouse, the town across the water and the boat that is out today, with the time since the last slip in front as
 * the one big number. `page`: on the quit's own page there is room for the clock too.
 */
export default function QuitHero({ quit, look, color, rough = false, bright = false, page = false, width, height }) {
  const [value, unit] = bigTime(look.ms);
  const day = look.built >= 10 && styles.day; // the sky is bright from the sunrise on
  const said = [
    `${quit.name}: free for ${value} ${unit}`,
    `Lighthouse: ${look.built ? PIECES[look.built - 1] : 'a lantern on a rock'}`,
    look.home ? `${look.home} ${look.home === 1 ? 'window' : 'windows'} lit in the town` : null,
    rough ? 'Rough water now' : null,
  ];
  return (
    <View style={{ height, overflow: 'hidden' }} accessible accessibilityLabel={said.filter(Boolean).join('. ')}>
      <QuitLight built={look.built} home={look.home} boat={look.boat} rough={rough} bright={bright} id={quit.id} color={color} width={width} height={height} alive />
      <View style={styles.heroText}>
        <Text style={[styles.name, day]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {page ? 'Free for' : quit.name}
        </Text>
        <Text style={styles.big} maxFontSizeMultiplier={1.15}>
          {value}
          <Text style={[styles.unit, day]}> {unit}</Text>
        </Text>
        {page && look.ms < SECONDS_MS ? <Seconds since={quit.startedAt} style={day} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroText: { paddingHorizontal: 18, paddingTop: 16, alignItems: 'flex-start', maxWidth: '64%' },
  name: { color: '#D5DAF5', fontSize: 15, fontWeight: '700' },
  big: { color: colors.text, fontSize: 56, lineHeight: 62, ...numBold },
  unit: { fontSize: 22, color: '#D5DAF5' },
  clock: { color: '#C3CAEC', fontSize: 16, ...num },
  day: { color: '#FFFFFF' },
});
