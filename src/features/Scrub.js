import React, { useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture } from 'react-native-gesture-handler';

const clamp = (n) => Math.max(0, Math.min(1, n));

// Everything happens in plain JavaScript. Written here and not inside usePanGesture(…), where the build would turn each
// function into one for the interface's own thread.
const touch = (more) => ({ runOnJS: true, disableReanimated: true, shouldCancelWhenOutside: false, ...more });

/**
 * What a finger slides along: `onAt(part, by)` says where it is, from 0 (left) to 1 (right), and how far it went since it
 * got there, in the same measure. It is a native gesture: once it has the finger, neither the page, the tabs nor the sheet
 * take it away, however crooked it goes.
 * `now`: it has the finger as soon as it touches, for a bar. Without it only once it goes sideways, or rests for a
 * moment, so the page still scrolls from there. `inset`: room on each side that isn't part of it.
 */
export default function Scrub({ onStart, onAt, onEnd, now = false, inset = 0, children, ...rest }) {
  const [width, setWidth] = useState(0);
  const long = width - inset * 2;
  const move = (e) => {
    if (long > 0) onAt(clamp((e.x - inset) / long), (e.translationX || 0) / long);
  };
  const start = (e) => {
    onStart?.();
    move(e);
  };
  const end = () => onEnd?.();
  const slide = usePanGesture(
    now
      ? touch({ minDistance: 0, onBegin: start, onUpdate: move, onFinalize: end })
      : touch({ activeOffsetX: [-5, 5], failOffsetY: [-12, 12], onActivate: start, onUpdate: move, onDeactivate: end })
  );
  const still = usePanGesture(touch({ enabled: !now, activateAfterLongPress: 180, onActivate: start, onUpdate: move, onDeactivate: end }));
  return (
    <GestureDetector gesture={useCompetingGestures(slide, still)}>
      <View {...rest} collapsable={false} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {children}
      </View>
    </GestureDetector>
  );
}
