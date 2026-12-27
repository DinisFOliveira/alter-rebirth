import React, { useContext, useEffect, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PageContext, pageView } from './nav';

const GAP = 24;

/**
 * Room for the keyboard at the end of what scrolls, and the field you are writing in brought above it. The iPhone does it by
 * itself (automaticallyAdjustKeyboardInsets); on Android, with the app drawn behind the system's bars, the keyboard just
 * comes over the page. `scroll`: the ref of the ScrollView this is the last thing of; without it, the tab's own.
 */
export default function KeyboardRoom({ scroll }) {
  const { bottom } = useSafeAreaInsets();
  const page = useContext(PageContext);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height)),
      Keyboard.addListener('keyboardDidHide', () => setHeight(0)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  // Once the room is there: before it, the page may have nowhere left to scroll to.
  const bring = () => {
    const field = height ? TextInput.State.currentlyFocusedInput() : null;
    const view = scroll ? scroll.current : pageView(page);
    if (!field || !view?.scrollResponderScrollNativeHandleToKeyboard) return;
    // It counts from the top of the screen, and in a sheet the page starts lower, under the title.
    const go = (top) => view.scrollResponderScrollNativeHandleToKeyboard(field, GAP + Math.max(0, top || 0), true);
    const box = view.getNativeScrollRef?.() ?? view;
    if (box.measureInWindow) box.measureInWindow((x, y) => go(y));
    else go(0);
  };
  return <View onLayout={bring} style={{ height: height ? height + bottom : 0 }} />;
}
