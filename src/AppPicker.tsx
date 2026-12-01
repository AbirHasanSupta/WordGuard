import { useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { installedApps } from './apps';
import { Btn, C, Row, T } from './ui';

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
  const data = installedApps().filter((a) => a.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg, padding: 16, paddingTop: Math.max(16, insets.top + 8), paddingBottom: Math.max(16, insets.bottom) }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search apps"
          placeholderTextColor={C.mute}
          autoCapitalize="none"
          style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: C.text }}
        />
        <Row style={{ marginVertical: 12 }}>
          <Btn style={{ flex: 1 }} kind="ghost" title="All apps" onPress={() => onChange([])} />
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
                style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}
              >
                <T>{item.name}</T>
                <T color={C.accent}>{on ? '✓' : ''}</T>
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}
