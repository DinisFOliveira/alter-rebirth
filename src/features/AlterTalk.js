import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { pickLine } from './alterLines';
import { hear, heard } from './heard';
import { nextCore } from './nextRules';

const native = Platform.OS !== 'web';
// Long enough to read it twice.
const readMs = (text) => 2200 + text.length * 60;

/** Your alter's voice: `talk` says a line that fits the moment, `said` is what it is saying now (for SpeechBubble). */
export function useAlterTalk(state, now, level) {
  const [said, setSaid] = useState(null);
  const last = useRef(null);
  useEffect(() => {
    if (!said) return undefined;
    const id = setTimeout(() => setSaid(null), readMs(said.text));
    return () => clearTimeout(id);
  }, [said]);
  const talk = () => {
    // The first tap is about the habit the row under it asks for.
    const first = nextCore(state, now)?.habit?.id;
    last.current = pickLine(state, now, level, last.current, Math.random(), { first, heard: heard() });
    hear(last.current.line, last.current.day, !state.demo);
    setSaid(last.current);
    AccessibilityInfo.announceForAccessibility?.(last.current.text);
  };
  return { said, talk };
}

/** What the alter says, in a bubble over its head. `bottom` is how far up its tail points, in the box it is in. */
export function SpeechBubble({ said, bottom }) {
  if (!said) return null;
  return <Bubble key={said.turn} text={said.text} bottom={bottom} />;
}

function Bubble({ text, bottom }) {
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(pop, { toValue: 1, duration: 260, easing: Easing.bezier(0.34, 1.56, 0.64, 1), useNativeDriver: native }).start();
  }, [pop]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.box, { bottom, opacity: pop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }, { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}
    >
      <View style={styles.bubble}>
        <Text style={styles.text}>{text}</Text>
      </View>
      <View style={styles.tail} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  bubble: { maxWidth: 290, backgroundColor: '#F4F4FA', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 11 },
  text: { color: '#14141C', fontSize: 16, lineHeight: 21, fontWeight: '700', textAlign: 'center' },
  // A small triangle, from the borders of an empty box.
  tail: { width: 0, height: 0, borderLeftWidth: 9, borderRightWidth: 9, borderTopWidth: 11, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#F4F4FA', marginTop: -1 },
});
