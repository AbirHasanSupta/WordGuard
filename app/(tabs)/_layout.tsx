import { ColorValue, Pressable, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLock } from '../../src/LockContext';
import { Badge, C, Row, T } from '../../src/ui';

const tabIcon =
  (name: keyof typeof Ionicons.glyphMap, offName: keyof typeof Ionicons.glyphMap) =>
  ({ focused, color }: { focused: boolean; color: ColorValue; size: number }) => (
    <View
      style={{
        width: 52,
        height: 28,
        borderRadius: 999,
        backgroundColor: focused ? C.accentSoft : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={focused ? name : offName} size={20} color={color as string} />
    </View>
  );

export default function Layout() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(10, insets.bottom);
  const { unlocked, lockEnabled, lockNow, requireUnlock } = useLock();

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: C.bg,
          borderBottomWidth: 1,
          borderBottomColor: C.line,
        },
        headerTitleStyle: {
          color: C.text,
          fontWeight: '700',
          fontSize: 20,
          letterSpacing: -0.3,
        },
        headerShadowVisible: false,
        headerRight: () =>
          lockEnabled ? (
            <Pressable
              onPress={() => (unlocked ? lockNow() : requireUnlock())}
              hitSlop={8}
              style={{ marginRight: 16 }}
            >
              <Badge
                icon={unlocked ? 'lock-open-outline' : 'lock-closed-outline'}
                label={unlocked ? 'Unlocked' : 'Locked'}
                tone={unlocked ? 'ok' : 'mute'}
              />
            </Pressable>
          ) : null,
        tabBarStyle: {
          backgroundColor: C.card,
          borderTopColor: C.line,
          borderTopWidth: 1,
          height: 60 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 2 },
        tabBarIconStyle: { width: 52, height: 28 },
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.mute,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: () => (
            <Row style={{ gap: 9 }}>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 10,
                  backgroundColor: C.accentSoft,
                  borderWidth: 1,
                  borderColor: C.accentBorder,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="shield-checkmark" size={16} color={C.accent} />
              </View>
              <View>
                <T size={17} bold>WordGuard</T>
              </View>
            </Row>
          ),
          tabBarIcon: tabIcon('shield-checkmark', 'shield-checkmark-outline'),
        }}
      />
      <Tabs.Screen
        name="apps"
        options={{ title: 'Apps', tabBarIcon: tabIcon('apps', 'apps-outline') }}
      />
      <Tabs.Screen
        name="rules"
        options={{ title: 'Rules', tabBarIcon: tabIcon('list', 'list-outline') }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'Activity', tabBarIcon: tabIcon('pulse', 'pulse-outline') }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: tabIcon('settings', 'settings-outline') }}
      />
    </Tabs>
  );
}
