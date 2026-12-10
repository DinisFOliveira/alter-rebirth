import { useNavigation, useRouter } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';

import { colors } from './theme';

/**
 * Sheets are real iOS sheets (expo-router's sheet/[id] screen, a native form sheet), like Macros.
 * <PageSheet> keeps its old shape (visible / onClose / children): while visible it opens a sheet
 * screen and hands its children over to it, so they keep the state of the component that owns them.
 */

/** id -> { children, color, onClose, closing } */
const sheets = new Map();
/** id -> the sheet screen's navigation, once it is on screen */
const screens = new Map();
const listeners = new Set();
let seq = 0;

function emit() {
  listeners.forEach((l) => l());
}
function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function update(id, patch) {
  const s = sheets.get(id);
  if (!s) return;
  sheets.set(id, { ...s, ...patch });
  emit();
}

export function PageSheet({ visible, onClose, color = colors.bg, children }) {
  const router = useRouter();
  const open = useRef(/** @type {string | null} */ (null));
  // Opening and closing follow `visible`.
  useLayoutEffect(() => {
    if (!visible) return undefined;
    seq += 1;
    const id = `s${seq}`;
    open.current = id;
    sheets.set(id, { children, color, onClose, closing: false });
    emit();
    router.push({ pathname: '/sheet/[id]', params: { id } });
    return () => {
      open.current = null;
      // Closed from here (Done, Cancel, a save): take the sheet down. Its content stays while it slides away.
      update(id, { closing: true });
      screens.get(id)?.goBack();
      setTimeout(() => {
        sheets.delete(id);
        emit();
      }, 1000);
    };
    // Only `visible` opens or closes it; the content is handed over below on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  // Every render hands the sheet its latest content.
  useLayoutEffect(() => {
    if (open.current) update(open.current, { children, color, onClose });
  });
  return null;
}

/** The content of the sheet screen sheet/[id]. */
export function SheetScreen({ id }) {
  const navigation = useNavigation();
  const sheet = useSyncExternalStore(subscribe, () => sheets.get(id));
  useEffect(() => {
    // Left over after a reload, or closed before it got on screen.
    const s = sheets.get(id);
    if (!s || s.closing) {
      navigation.goBack();
      return undefined;
    }
    screens.set(id, navigation);
    return () => {
      screens.delete(id);
      // Swiped down: tell the owner it closed.
      const now = sheets.get(id);
      if (now && !now.closing) {
        update(id, { closing: true });
        now.onClose?.();
      }
    };
  }, [id, navigation]);
  return (
    // On the iPhone the sheet's top edge is where you drag it, which can swallow a tap on Done or Cancel: start a little lower.
    <View style={{ flex: 1, backgroundColor: sheet?.color ?? colors.bg, paddingTop: Platform.OS === 'ios' ? 10 : 0 }}>{sheet?.children ?? null}</View>
  );
}
