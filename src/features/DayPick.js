import React, { useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';
import Scrub from './Scrub';

/**
 * A chart of days that you slide a finger along, or tap, to see each one. `near(x, width)`: the day closest to that point
 * across it, or null. `sel` is the one picked: tapping it again lets it go. `children(width)` draws it, `label` says it to VoiceOver.
 */
export default function DayPick({ near, sel, onSel, height, label, style, children }) {
  const [width, setWidth] = useState(0);
  const slide = (part) => {
    const day = near(part * width, width);
    if (day == null || day === sel) return;
    Haptics.selectionAsync().catch(() => {});
    onSel(day);
  };
  const tap = (e) => {
    // The phone gives locationX; the browser's click only has offsetX.
    const x = e.nativeEvent.locationX ?? e.nativeEvent.offsetX;
    const day = width > 0 && Number.isFinite(x) ? near(x, width) : null;
    onSel(day === sel ? null : day);
  };
  return (
    <Scrub onAt={slide} style={style}>
      <Pressable style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={tap} accessibilityRole="image" accessibilityLabel={label}>
        <View pointerEvents="none">{width > 0 ? children(width) : null}</View>
      </Pressable>
    </Scrub>
  );
}
