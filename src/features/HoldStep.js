import React, { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';
import { holdClock } from './holdClock';

/** A + or a −: a tap is one step, and held it keeps going, faster and faster. `onStep` takes one step. */
export default function HoldStep({ onStep, disabled = false, ...rest }) {
  const [clock] = useState(holdClock);
  useEffect(() => {
    clock.use(() => {
      Haptics.selectionAsync().catch(() => {});
      onStep();
    });
  }, [clock, onStep]);
  // At the end of what it can go to, and when it leaves the screen.
  useEffect(() => {
    if (disabled) clock.stop();
  }, [clock, disabled]);
  useEffect(() => () => clock.stop(), [clock]);
  return <Pressable accessibilityRole="button" {...rest} disabled={disabled} onPressIn={() => clock.start()} onPressOut={() => clock.stop()} onPress={() => clock.tap()} />;
}
