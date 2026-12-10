import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from './theme';

const WIDTH = 280;
const HEAD = 46;
const ROW = 50;

/**
 * The menu that opens where you held something, over a dimmed screen: a title, then actions with icons.
 * menu: { title, anchor: { y, height } (window points), items: [{ label, icon, destructive?, onPress }] } | null
 */
export default function HoldMenu({ menu, onClose }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const items = menu?.items || [];
  const menuH = HEAD + items.length * ROW + 10;
  let top = 0;
  if (menu) {
    const { y, height: h } = menu.anchor || { y: height / 3, height: 0 };
    const below = y + h + 6;
    top = below + menuH <= height - insets.bottom - 12 ? below : y - menuH - 6;
    top = Math.max(insets.top + 12, Math.min(top, height - insets.bottom - 12 - menuH));
  }
  const left = Math.max(16, (width - WIDTH) / 2);

  // Close first; on the iPhone a sheet can't open while this one is still fading out.
  const run = (item) => {
    onClose();
    setTimeout(item.onPress, Platform.OS === 'ios' ? 320 : 0);
  };

  return (
    <Modal visible={!!menu} transparent animationType="fade" onRequestClose={onClose}>
      {/* The dimmed screen fills the modal as its root (an absolutely placed backdrop came out empty on the iPhone),
          so a tap anywhere outside the menu closes it. */}
      <Pressable style={styles.backdrop} onPress={onClose} accessible={false}>
        {menu ? (
          <View style={[styles.menu, { top, left }]} accessibilityViewIsModal onStartShouldSetResponder={() => true}>
            <Text style={styles.title} numberOfLines={1}>
              {menu.title}
            </Text>
            {items.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => run(item)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }]}
              >
                <Ionicons name={item.icon} size={22} color={item.destructive ? colors.danger : colors.text} style={styles.icon} />
                <Text style={[styles.label, item.destructive && { color: colors.danger }]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  menu: {
    position: 'absolute',
    width: WIDTH,
    paddingBottom: 10,
    borderRadius: 26,
    backgroundColor: '#22222F',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderHi,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
    overflow: 'hidden',
  },
  title: {
    color: colors.muted,
    fontSize: 14,
    height: HEAD,
    lineHeight: HEAD,
    paddingHorizontal: 22,
    paddingTop: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    height: ROW,
    paddingHorizontal: 22,
    gap: 16,
  },
  icon: { width: 24, textAlign: 'center' },
  label: { color: colors.text, fontSize: 17 },
});

/**
 * On the iPhone, holding `children` opens the system's own menu (the one Macros uses), with SF Symbols.
 * Elsewhere `children` is returned as it is and keeps its own onLongPress (the menu above).
 * items: [{ label, sf, destructive?, onPress }]. A tap still goes to the child's own onPress.
 */
export function NativeHold({ title, items, children }) {
  if (Platform.OS !== 'ios' || !items) return children;
  return (
    <Link
      href="/"
      asChild
      // A tap isn't a link: only the row's own onPress runs.
      onPress={(ev) => ev?.preventDefault?.()}
    >
      <Link.Trigger>{children}</Link.Trigger>
      <Link.Menu title={title}>
        {items.map((item) => (
          <Link.MenuAction
            key={item.label}
            title={item.label}
            icon={item.sf}
            destructive={!!item.destructive}
            // Let the menu finish closing before a sheet opens.
            onPress={() => setTimeout(item.onPress, 300)}
          />
        ))}
      </Link.Menu>
    </Link>
  );
}
