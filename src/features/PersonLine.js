import React, { useState } from 'react';
import { Linking, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './components';
import { useStore } from './store';
import { accentStyles, colors, MIN_TAP } from './theme';

const ASK = 'Rough evening. Got 5 minutes for a call?';

const clean = (tel) => tel.replace(/[^\d+]/g, '');

/** The one person you would call: a name and a number, kept on the phone. One tap calls, or writes the message that is hard to write. */
export default function PersonLine() {
  const { state, setPref } = useStore();
  const person = state.prefs?.person;
  const [edit, setEdit] = useState(null); // { name, tel } while you write
  const open = (url) => Linking.openURL(url).catch(() => {});

  if (edit) {
    const ready = edit.name.trim() && clean(edit.tel).length >= 3;
    return (
      <View style={styles.box}>
        <TextInput
          value={edit.name}
          onChangeText={(name) => setEdit({ ...edit, name })}
          placeholder="Who would you call?"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Their name"
          textContentType="name"
          autoFocus
          style={styles.input}
        />
        <TextInput
          value={edit.tel}
          onChangeText={(tel) => setEdit({ ...edit, tel })}
          placeholder="Phone number"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Their phone number"
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          style={styles.input}
        />
        <Button
          label="Save"
          disabled={!ready}
          onPress={() => {
            setPref('person', { name: edit.name.trim(), tel: clean(edit.tel) });
            setEdit(null);
          }}
        />
        {person ? (
          <Pressable
            onPress={() => {
              setPref('person', undefined);
              setEdit(null);
            }}
            accessibilityRole="button"
            style={styles.link}
          >
            <Text style={styles.linkText}>Remove</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (!person) {
    return (
      <Pressable onPress={() => setEdit({ name: '', tel: '' })} accessibilityRole="button" style={styles.add}>
        <Ionicons name="person-add" size={20} color={colors.accentText} />
        <Text style={styles.addText}>Add your person, one tap away</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Text style={styles.name} numberOfLines={1}>
          {person.name}
        </Text>
        <Pressable onPress={() => setEdit(person)} accessibilityRole="button" accessibilityLabel={`Change ${person.name}`} style={styles.link}>
          <Text style={styles.linkText}>Change</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="Call" onPress={() => open(`tel:${person.tel}`)} style={{ flex: 1 }} />
        {/* iOS wants & before the text, Android wants ?. */}
        <Button label="Message" outline color={colors.accentText} onPress={() => open(`sms:${person.tel}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(ASK)}`)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const styles = accentStyles(() => ({
  box: { gap: 10, marginTop: 10, marginBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  name: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '800' },
  input: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, fontSize: 16, paddingHorizontal: 14 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: MIN_TAP, marginTop: 4, marginBottom: 6 },
  addText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
  link: { minHeight: MIN_TAP, justifyContent: 'center' },
  linkText: { color: colors.accentText, fontSize: 15, fontWeight: '600' },
}));
