import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppAvatar } from './AppAvatar';
import { installedApps } from './apps';
import { Btn, C, EmptyState, Input, Row, SegmentedControl, T } from './ui';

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
  const [kind, setKind] = useState<'all' | 'user' | 'system'>('all');
  const insets = useSafeAreaInsets();
  const needle = q.trim().toLowerCase();

  const data = useMemo(
    () =>
      installedApps().filter(
        (a) =>
          (kind === 'all' || (kind === 'system') === a.system) &&
          (!needle || a.name.toLowerCase().includes(needle) || a.pkg.toLowerCase().includes(needle))
      ),
    [kind, needle]
  );

  const handleClose = () => {
    setQ('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          paddingTop: Math.max(16, insets.top + 8),
        }}
      >
        {/* Header */}
        <Row
          style={{
            justifyContent: 'space-between',
            paddingHorizontal: 18,
            paddingBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: C.line,
          }}
        >
          <View>
            <T size={18} bold>Target Apps</T>
            <T size={12} color={C.mute}>
              {selected.length === 0
                ? 'Applying to all monitored apps'
                : `${selected.length} ${selected.length === 1 ? 'app' : 'apps'} selected`}
            </T>
          </View>
          <Pressable
            onPress={handleClose}
            hitSlop={10}
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: C.cardAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="close" size={18} color={C.textSecondary} />
          </Pressable>
        </Row>

        {/* Controls */}
        <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
          <Input
            value={q}
            onChangeText={setQ}
            placeholder="Search app name or package..."
            icon="search"
            autoCapitalize="none"
          />
          <SegmentedControl
            value={kind}
            onChange={setKind}
            options={[
              { label: 'All', value: 'all' },
              { label: 'Installed', value: 'user' },
              { label: 'System', value: 'system' },
            ]}
          />
        </View>

        <FlatList
          data={data}
          keyExtractor={(a) => a.pkg}
          initialNumToRender={18}
          maxToRenderPerBatch={18}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 20 }}
          ListEmptyComponent={
            <EmptyState
              icon="apps-outline"
              title="No matching apps"
              subtitle="Try clearing the search query or switching app category."
            />
          }
          renderItem={({ item }) => {
            const on = selected.includes(item.pkg);
            return (
              <Pressable
                onPress={() => onChange(on ? selected.filter((x) => x !== item.pkg) : [...selected, item.pkg])}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 11,
                  paddingHorizontal: 12,
                  marginBottom: 6,
                  borderRadius: 14,
                  backgroundColor: on ? C.accentSoft : C.card,
                  borderWidth: 1,
                  borderColor: on ? C.accentBorder : C.line,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Row style={{ flex: 1, paddingRight: 12, gap: 11 }}>
                  <AppAvatar name={item.name} pkg={item.pkg} size={36} enabled={on || selected.length === 0} />
                  <View style={{ flex: 1 }}>
                    <T semi numberOfLines={1}>{item.name}</T>
                    <T color={C.mute} size={11.5} numberOfLines={1}>{item.pkg}</T>
                  </View>
                </Row>
                <Ionicons
                  name={on ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={on ? C.accent : C.dim}
                />
              </Pressable>
            );
          }}
        />

        {/* Sticky Footer */}
        <Row
          style={{
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: Math.max(16, insets.bottom + 8),
            borderTopWidth: 1,
            borderTopColor: C.line,
            backgroundColor: C.card,
            gap: 10,
          }}
        >
          <Btn
            style={{ flex: 1 }}
            kind="secondary"
            title="All Apps"
            onPress={() => onChange([])}
          />
          <Btn
            style={{ flex: 1.5 }}
            icon="checkmark"
            title={selected.length ? `Apply (${selected.length})` : 'Apply (All Apps)'}
            onPress={handleClose}
          />
        </Row>
      </View>
    </Modal>
  );
}
