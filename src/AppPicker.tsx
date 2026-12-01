import { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { installedApps } from './apps';
import { Btn, C, Input, Row, T } from './ui';

export default function AppPicker({
  visible,
  selected,
  onChange,
  onClose,
}: {
  visible: boolean;
  selected: string[];
  onChange: (v: string[]) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const insets = useSafeAreaInsets();
  const needle = q.trim().toLowerCase();
  const data = installedApps().filter(
    (a) => !needle || a.name.toLowerCase().includes(needle) || a.pkg.toLowerCase().includes(needle)
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          paddingHorizontal: 16,
          paddingTop: Math.max(16, insets.top + 8),
          paddingBottom: Math.max(16, insets.bottom),
        }}
      >
        <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <T size={18} bold>Choose Apps</T>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={22} color={C.mute} />
          </Pressable>
        </Row>

        <Input
          value={q}
          onChangeText={setQ}
          placeholder="Search by app name or package"
          icon="search"
          autoCapitalize="none"
        />

        <Row style={{ marginVertical: 12 }}>
          <Btn style={{ flex: 1 }} kind="secondary" title="All apps" onPress={() => onChange([])} />
          <Btn style={{ flex: 1 }} title={`Done (${selected.length || 'all'})`} onPress={onClose} />
        </Row>

        <FlatList
          data={data}
          keyExtractor={(a) => a.pkg}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const on = selected.includes(item.pkg);
            return (
              <Pressable
                onPress={() => onChange(on ? selected.filter((x) => x !== item.pkg) : [...selected, item.pkg])}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <T semi>{item.name}</T>
                  <T color={C.mute} size={11} numberOfLines={1}>{item.pkg}</T>
                </View>
                <Ionicons
                  name={on ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={on ? C.accent : C.mute}
                />
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}
